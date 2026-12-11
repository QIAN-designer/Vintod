const crypto = require('crypto');
const AppError = require('./utils/appError');
const { hashPassword, verifyPassword } = require('../utils/password.util');
const emailProvider = require('../providers/email.provider');

const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas

const createVerificationTokenPair = () => {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + VERIFICATION_TTL_MS);
  return { rawToken, tokenHash, expiresAt };
};

const buildVerifyUrl = (rawToken) => {
  const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:4200').replace(/\/$/, '');
  return `${frontendUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
};
const {
  generateAccessToken,
  generateRefreshToken,
  generateToken,
  verifyRefreshToken,
  decodeToken,
  getTokenExpirationDate,
} = require('../utils/jwt.util');
const usersRepo = require('../repos/users.repo');
const profilesRepo = require('../repos/profiles.repo');
const backlistRepo = require('../repos/backlist.repo');
const refreshTokenRepo = require('../repos/refreshToken.repo');

/**
 * Registra un nuevo usuario creando atómicamente User + Profile
 */
const register = async (userData) => {
  const { email, password, username, ...profileDetails } = userData;

  // 1. Validar que el email no esté en uso
  const existingEmail = await usersRepo.findByEmail(email);
  if (existingEmail) {
    throw new AppError('El correo electrónico ya está registrado', 400);
  }

  // 2. Validar que el username no esté en uso
  const existingUsername = await profilesRepo.findByUsername(username);
  if (existingUsername) {
    throw new AppError('El nombre de usuario ya está en uso', 400);
  }

  // 3. Hashear password con Argon2
  const hashedPassword = await hashPassword(password);

  // 4. Obtener o crear rol USER por defecto
  let userRole = await usersRepo.findRoleByName('USER');
  if (!userRole) {
    userRole = await usersRepo.ensureRole('USER', 'Usuario comprador/vendedor del marketplace');
  }

  // 5. Generar token de verificación (24h) y crear User (emailVerified: false) + Profile
  const { rawToken, tokenHash, expiresAt: verificationExpiresAt } = createVerificationTokenPair();

  const newUser = await usersRepo.createUserWithProfile({
    email,
    password: hashedPassword,
    roleId: userRole.id,
    emailVerified: false,
    emailVerificationTokenHash: tokenHash,
    emailVerificationExpiresAt: verificationExpiresAt,
    profileData: {
      username,
      ...profileDetails,
    },
  });

  // 6. Enviar correo de verificación redactado con IA (Groq) vía Resend
  const verifyUrl = buildVerifyUrl(rawToken);
  const emailDelivery = await emailProvider.sendVerificationEmail({
    to: newUser.email,
    username,
    city: profileDetails.city || '',
    verifyUrl,
  });

  return {
    requiresEmailVerification: true,
    user: newUser,
    emailDelivery,
  };
};

/**
 * Autentica usuario por email y password
 */
const login = async ({ email, password }) => {
  // 1. Buscar usuario con su password hasheado
  const user = await usersRepo.findByEmailWithPassword(email);

  if (!user) {
    throw new AppError('Credenciales inválidas', 401);
  }

  // 2. Verificar soft delete (deletedAt)
  if (user.deletedAt) {
    throw new AppError('Esta cuenta ha sido eliminada o dada de baja.', 403);
  }

  // 3. Verificar estado de la cuenta
  if (!user.isActive) {
    throw new AppError('Tu cuenta está desactivada o suspendida. Contacta con soporte.', 403);
  }

  // 4. Verificar contraseña con Argon2
  const isMatch = await verifyPassword(user.password, password);
  if (!isMatch) {
    throw new AppError('Credenciales inválidas', 401);
  }

  // 4.5 Bloquear inicio de sesión si el correo aún no ha sido verificado
  if (user.emailVerified === false) {
    throw new AppError(
      'Debes verificar tu correo electrónico antes de iniciar sesión. Revisa tu bandeja de entrada o solicita un nuevo enlace.',
      403
    );
  }

  // 5. Generar Access Token y Refresh Token
  const roleName = user.role ? user.role.name : 'USER';
  const payload = {
    userId: user.id,
    email: user.email,
    role: roleName,
  };

  const accessToken = generateAccessToken(payload);
  const refreshToken = generateRefreshToken({ userId: user.id });

  // 6. Guardar Refresh Token en la BBDD
  const expiresAt = getTokenExpirationDate(refreshToken, 7);
  await refreshTokenRepo.createRefreshToken({
    token: refreshToken,
    userId: user.id,
    expiresAt,
  });

  // 7. Devolver datos excluyendo explícitamente el campo password
  const { password: _, ...userWithoutPassword } = user;

  return {
    user: userWithoutPassword,
    token: accessToken,
    accessToken,
    refreshToken,
  };
};

/**
 * Renueva el access_token a partir de un refresh_token válido en cookie/body y BBDD
 */
const refreshSession = async (oldRefreshToken) => {
  if (!oldRefreshToken) {
    throw new AppError('Refresh token no proporcionado', 401);
  }

  // 1. Verificar firma y vigencia del refresh token
  let decoded;
  try {
    decoded = verifyRefreshToken(oldRefreshToken);
  } catch (err) {
    // Si caducó o es inválido, eliminarlo de la BBDD si existía
    await refreshTokenRepo.deleteRefreshToken(oldRefreshToken);
    throw new AppError('Refresh token inválido o expirado', 401);
  }

  // 2. Verificar en la BBDD que exista, no esté revocado y no haya expirado
  const storedToken = await refreshTokenRepo.findValidRefreshToken(oldRefreshToken);
  if (!storedToken || !storedToken.user) {
    await refreshTokenRepo.deleteRefreshToken(oldRefreshToken);
    throw new AppError('Refresh token revocado, no encontrado o usuario inexistente', 401);
  }

  const user = storedToken.user;
  if (!user.isActive || user.deletedAt) {
    await refreshTokenRepo.deleteAllUserTokens(user.id);
    throw new AppError('Usuario inactivo o suspendido', 403);
  }

  // 3. Eliminar el refresh token anterior de la BBDD (rotación de tokens)
  await refreshTokenRepo.deleteRefreshToken(oldRefreshToken);

  // 4. Generar nuevo Access Token y nuevo Refresh Token
  const roleName = user.role ? user.role.name : 'USER';
  const payload = {
    userId: user.id,
    email: user.email,
    role: roleName,
  };

  const newAccessToken = generateAccessToken(payload);
  const newRefreshToken = generateRefreshToken({ userId: user.id });

  // 5. Guardar nuevo Refresh Token en la BBDD
  const expiresAt = getTokenExpirationDate(newRefreshToken, 7);
  await refreshTokenRepo.createRefreshToken({
    token: newRefreshToken,
    userId: user.id,
    expiresAt,
  });

  const { password: _, ...userWithoutPassword } = user;

  return {
    user: userWithoutPassword,
    token: newAccessToken,
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  };
};

/**
 * Obtiene los datos del usuario actual autenticado
 */
const getMe = async (userId) => {
  const user = await usersRepo.findById(userId);
  if (!user || user.deletedAt) {
    throw new AppError('Usuario no encontrado', 404);
  }
  return user;
};

/**
 * Revoca un token añadiéndolo a la tabla backlist
 * @param {string} token - Token JWT a revocar
 * @param {string|null} userId - ID del usuario asociado (opcional)
 */
const revoke_token = async (token, userId = null) => {
  if (!token) {
    throw new AppError('Token no proporcionado para revocar', 400);
  }

  let expiresAt = null;
  try {
    const decoded = decodeToken(token);
    if (decoded && decoded.exp) {
      expiresAt = new Date(decoded.exp * 1000);
    }
  } catch (e) {}

  return await backlistRepo.addToBacklist({
    token,
    userId,
    expiresAt,
  });
};

/**
 * Realiza el logout de un usuario:
 * - Limpia tokens expirados de backlist y refresh_tokens
 * - Si el access_token aún no ha expirado, lo añade a backlist para impedir su reutilización
 * - Elimina físicamente el refresh_token (y los del usuario) de refresh_tokens en la BBDD
 */
const logout = async ({ accessToken, refreshToken, userId = null }) => {
  // Resolver userId desde los tokens si no vino en req.user (incluso si están caducados)
  let resolvedUserId = userId;
  if (!resolvedUserId && accessToken) {
    const decodedAccess = decodeToken(accessToken);
    resolvedUserId = decodedAccess?.userId || decodedAccess?.id || null;
  }
  if (!resolvedUserId && refreshToken) {
    const decodedRefresh = decodeToken(refreshToken);
    resolvedUserId = decodedRefresh?.userId || decodedRefresh?.id || null;
  }

  // Limpiar tokens caducados acumulados en backlist y refresh_tokens
  await Promise.all([
    backlistRepo.cleanExpiredTokens(),
    refreshTokenRepo.cleanExpiredTokens(),
  ]);

  // Revocar access_token en backlist solo si aún no ha expirado
  if (accessToken) {
    const decodedAccess = decodeToken(accessToken);
    const expiresAt = decodedAccess?.exp ? new Date(decodedAccess.exp * 1000) : null;
    if (!expiresAt || expiresAt > new Date()) {
      await revoke_token(accessToken, resolvedUserId);
    }
  }

  // Eliminar físicamente el/los refresh token(s) de la BBDD
  if (refreshToken) {
    await refreshTokenRepo.deleteRefreshToken(refreshToken);
  }
  if (resolvedUserId) {
    await refreshTokenRepo.deleteAllUserTokens(resolvedUserId);
  }

  return {
    message: 'Sesión cerrada exitosamente. Tokens eliminados de la BBDD.',
  };
};

/**
 * Verifica el correo electrónico de un usuario a partir del token del enlace mágico.
 */
const verifyEmail = async (rawToken) => {
  const token = typeof rawToken === 'string' ? rawToken.trim() : '';
  if (!token) {
    throw new AppError('Token de verificación no proporcionado.', 400);
  }

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const user = await usersRepo.findByVerificationTokenHash(tokenHash);

  if (!user) {
    throw new AppError('El enlace de verificación es inválido o ya fue utilizado.', 400);
  }

  if (user.emailVerificationExpiresAt && new Date(user.emailVerificationExpiresAt) < new Date()) {
    throw new AppError(
      'El enlace de verificación ha caducado (24 horas). Solicita un nuevo correo de verificación.',
      400
    );
  }

  const verifiedUser = await usersRepo.markEmailAsVerified(user.id);
  return {
    verified: true,
    user: verifiedUser,
  };
};

/**
 * Reenvía un nuevo correo de verificación si la cuenta existe y aún no está verificada.
 */
const resendVerificationEmail = async (email) => {
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!cleanEmail) {
    throw new AppError('Debes indicar un correo electrónico válido.', 400);
  }

  const user = await usersRepo.findByEmailWithPassword(cleanEmail);
  if (!user || user.deletedAt || !user.isActive) {
    // Respuesta neutra para no enumerar cuentas
    return { sent: true };
  }

  if (user.emailVerified !== false) {
    return { alreadyVerified: true, sent: false };
  }

  const { rawToken, tokenHash, expiresAt } = createVerificationTokenPair();
  await usersRepo.updateVerificationToken(user.id, { tokenHash, expiresAt });

  const verifyUrl = buildVerifyUrl(rawToken);
  const emailDelivery = await emailProvider.sendVerificationEmail({
    to: user.email,
    username: user.profile?.username || user.email.split('@')[0],
    city: user.profile?.city || '',
    verifyUrl,
  });

  return {
    sent: true,
    emailDelivery,
  };
};

module.exports = {
  register,
  login,
  verifyEmail,
  resendVerificationEmail,
  refreshSession,
  getMe,
  revoke_token,
  logout,
};
