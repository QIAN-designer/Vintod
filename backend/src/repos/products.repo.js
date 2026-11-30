const { prisma } = require("../config/db");

const generateUniqueSlug = async title => {
    if (!title) return undefined;
    const baseSlug = title
        .toLowerCase()
        .trim()
        .replace(/[\s\W-]+/g, "-");

    let slug = baseSlug;
    let isUnique = false;
    let counter = 1;

    while (!isUnique) {
        const existing = await prisma.product.findUnique({
            where: { slug },
        });
        if (!existing) {
            isUnique = true;
        } else {
            slug = `${baseSlug}-${counter}`;
            counter++;
        }
    }

    return slug;
};

// Obtiene o crea entidades por defecto para garantizar consistencia si vienen solo como strings
const ensureDefaultEntities = async (data = {}) => {
    // 1. Rol y Usuario vendedor por defecto
    let sellerId = data.sellerId;
    if (!sellerId) {
        let defaultUser = await prisma.user.findFirst();
        if (!defaultUser) {
            let userRole = await prisma.role.findFirst({ where: { name: "USER" } });
            if (!userRole) {
                userRole = await prisma.role.create({
                    data: { name: "USER", description: "Usuario del marketplace" },
                });
            }
            defaultUser = await prisma.user.create({
                data: {
                    email: "seller@vintod.com",
                    password: "defaultPassword123",
                    roleId: userRole.id,
                    profile: {
                        create: {
                            username: "vintod_seller",
                            city: "Madrid",
                        },
                    },
                },
            });
        }
        sellerId = defaultUser.id;
    }

    // 2. Marca por defecto
    let brandId = data.brandId;
    if (!brandId) {
        const brandName = (data.brand || "Vintage").trim();
        const brandSlug = brandName.toLowerCase().replace(/[\s\W-]+/g, "-");
        let brand = await prisma.brand.findUnique({ where: { slug: brandSlug } });
        if (!brand) {
            brand = await prisma.brand.create({
                data: { name: brandName, slug: brandSlug },
            });
        }
        brandId = brand.id;
    }

    // 3. Categoría por defecto
    let categoryId = data.categoryId;
    if (!categoryId) {
        const catName = (data.category || "General").trim();
        const catSlug = catName.toLowerCase().replace(/[\s\W-]+/g, "-");
        let category = await prisma.category.findUnique({ where: { slug: catSlug } });
        if (!category) {
            category = await prisma.category.create({
                data: { name: catName, slug: catSlug },
            });
        }
        categoryId = category.id;
    }

    return { sellerId, brandId, categoryId };
};

// Convierte el formato relacional del nuevo modelo al formato amigable del frontend
const mapProduct = product => {
    if (!product) return product;
    const { id, variants, brand, category, seller, _count, ...rest } = product;

    // Variante principal / primera variante
    const primaryVariant = variants && variants.length > 0 ? variants[0] : null;

    // Imagen principal
    let coverImage = null;
    if (primaryVariant && primaryVariant.images && primaryVariant.images.length > 0) {
        const cover = primaryVariant.images.find(img => img.isCover) || primaryVariant.images[0];
        coverImage = cover ? cover.url : null;
    }

    return {
        _id: id,
        id,
        ...rest,
        visits: product.visits ?? 0,
        likesCount: _count?.likes ?? 0,
        // Compatibilidad con frontend catálogo
        price: primaryVariant ? primaryVariant.price : 0,
        size: primaryVariant ? primaryVariant.size : "",
        condition: primaryVariant ? primaryVariant.condition : "",
        color: primaryVariant ? primaryVariant.color : "",
        stock: primaryVariant ? primaryVariant.stock : 1,
        image: coverImage,
        brand: brand ? brand.name : "",
        brandId: product.brandId,
        category: category ? category.name : "",
        categoryId: product.categoryId,
        sellerId: product.sellerId,
        sellerName: seller ? (seller.profile ? seller.profile.username : seller.username || "") : "",
        // Relaciones completas embebidas
        variants: variants || [],
        brandInfo: brand || null,
        categoryInfo: category || null,
        sellerInfo: seller || null,
    };
};

const productInclude = {
    brand: true,
    category: true,
    seller: {
        include: {
            profile: true,
        },
    },
    variants: {
        include: {
            images: {
                orderBy: { sortOrder: 'asc' },
            },
        },
    },
    _count: {
        select: {
            likes: true,
        },
    },
};

const handleNotFound = async promise => {
    try {
        const result = await promise;
        return mapProduct(result);
    } catch (error) {
        if (error.code === "P2025") {
            return null;
        }
        throw error;
    }
};

const buildDynamicWhere = (filters = {}, isDeleted = false) => {
    const andConditions = [];

    if (isDeleted) {
        andConditions.push({ deletedAt: { not: null } });
    } else {
        andConditions.push({
            OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }],
        });
    }

    if (filters.search) {
        andConditions.push({
            OR: [
                { title: { contains: filters.search, mode: "insensitive" } },
                { description: { contains: filters.search, mode: "insensitive" } },
                { brand: { name: { contains: filters.search, mode: "insensitive" } } },
                { category: { name: { contains: filters.search, mode: "insensitive" } } },
            ],
        });
    }

    if (typeof filters.isActive === "boolean") {
        andConditions.push({ isActive: filters.isActive });
    }

    if (filters.status) {
        andConditions.push({ status: filters.status });
    }

    if (filters.brandId) {
        andConditions.push({ brandId: filters.brandId });
    } else if (filters.brand) {
        andConditions.push({
            brand: {
                OR: [
                    { name: { equals: filters.brand, mode: "insensitive" } },
                    { slug: { equals: filters.brand, mode: "insensitive" } },
                ],
            },
        });
    }

    if (Array.isArray(filters.categoryIds) && filters.categoryIds.length > 0) {
        andConditions.push({ categoryId: { in: filters.categoryIds } });
    } else if (filters.categoryId) {
        andConditions.push({ categoryId: filters.categoryId });
    } else if (filters.category) {
        andConditions.push({
            category: {
                OR: [
                    { name: { equals: filters.category, mode: "insensitive" } },
                    { slug: { equals: filters.category, mode: "insensitive" } },
                ],
            },
        });
    }

    if (filters.sellerId) {
        andConditions.push({ sellerId: filters.sellerId });
    } else if (filters.host) {
        const objectIdRegex = /^[0-9a-fA-F]{24}$/;
        if (objectIdRegex.test(filters.host)) {
            andConditions.push({ sellerId: filters.host });
        } else {
            andConditions.push({
                seller: {
                    OR: [
                        { email: { contains: filters.host, mode: "insensitive" } },
                        { profile: { username: { contains: filters.host, mode: "insensitive" } } },
                    ],
                },
            });
        }
    }

    if (filters.location) {
        andConditions.push({
            seller: {
                profile: {
                    OR: [
                        { city: { contains: filters.location, mode: "insensitive" } },
                        { country: { contains: filters.location, mode: "insensitive" } },
                    ],
                },
            },
        });
    }

    const variantConditions = {};
    if (filters.condition) {
        variantConditions.condition = { equals: filters.condition, mode: "insensitive" };
    }
    if (filters.size) {
        variantConditions.size = { equals: filters.size, mode: "insensitive" };
    }
    if (filters.color) {
        variantConditions.color = { contains: filters.color, mode: "insensitive" };
    }
    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
        variantConditions.price = {};
        if (filters.minPrice !== undefined) variantConditions.price.gte = filters.minPrice;
        if (filters.maxPrice !== undefined) variantConditions.price.lte = filters.maxPrice;
    }

    if (Object.keys(variantConditions).length > 0) {
        andConditions.push({
            variants: {
                some: variantConditions,
            },
        });
    }

    return andConditions.length === 1 ? andConditions[0] : { AND: andConditions };
};

const findAll = async (options = {}) => {
    const { filters = {}, sortBy = "createdAt", order = "desc", skip, take } = options;

    const where = buildDynamicWhere(filters, false);

    // Si ordena por price (que reside en la variante), ordenamos en memoria o por createdAt en DB
    const dbOrderBy = sortBy === "price" ? { createdAt: "desc" } : { [sortBy]: order };

    const queryOptions = {
        where,
        include: productInclude,
        orderBy: dbOrderBy,
    };

    if (skip !== undefined && sortBy !== "price") queryOptions.skip = Number(skip);
    if (take !== undefined && sortBy !== "price") queryOptions.take = Number(take);

    const [total, rawProducts] = await Promise.all([
        prisma.product.count({ where }),
        prisma.product.findMany(queryOptions),
    ]);

    let mapped = rawProducts.map(mapProduct);

    if (sortBy === "price") {
        mapped.sort((a, b) => (order === "asc" ? a.price - b.price : b.price - a.price));
        if (skip !== undefined && take !== undefined) {
            mapped = mapped.slice(Number(skip), Number(skip) + Number(take));
        }
    }

    return { products: mapped, total };
};

const findDeleted = async (filters = {}) => {
    const where = buildDynamicWhere(filters, true);
    const products = await prisma.product.findMany({
        where,
        include: productInclude,
        orderBy: { updatedAt: "desc" },
    });
    return products.map(mapProduct);
};

const findById = async id => {
    const product = await prisma.product.findFirst({
        where: { id, OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }] },
        include: productInclude,
    });
    return mapProduct(product);
};

const findBySlug = async slug => {
    const product = await prisma.product.findFirst({
        where: { slug, OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }] },
        include: productInclude,
    });
    return mapProduct(product);
};

const create = async productData => {
    const {
        title,
        description,
        price,
        size,
        condition,
        color,
        stock = 1,
        image,
        images = [],
        brand,
        category,
        brandId: rawBrandId,
        categoryId: rawCatId,
        sellerId: rawSellerId,
        isActive = true,
        status = "available",
    } = productData;

    const slug = await generateUniqueSlug(title);
    const { sellerId, brandId, categoryId } = await ensureDefaultEntities({
        brand,
        category,
        brandId: rawBrandId,
        categoryId: rawCatId,
        sellerId: rawSellerId,
    });

    // Creación secuencial compatible con MongoDB (evita deadlock/write conflict de transacciones interactivas)
    // 1. Crear producto base
    const product = await prisma.product.create({
        data: {
            title,
            slug,
            description,
            status,
            isActive,
            sellerId,
            categoryId,
            brandId,
        },
    });

    // 2. Crear variante asociada al producto
    const sku = `SKU-${slug.toUpperCase()}-1`;
    const variant = await prisma.productVariant.create({
        data: {
            sku,
            size: size || "M",
            color: color || null,
            condition: condition || "Muy bueno",
            price: typeof price === "number" ? price : parseFloat(price) || 0,
            stock: typeof stock === "number" ? stock : parseInt(stock, 10) || 1,
            productId: product.id,
        },
    });

    // 3. Crear imágenes asociadas a la variante
    const imgUrls = images.length > 0 ? images : image ? [image] : [];
    if (imgUrls.length > 0) {
        for (let i = 0; i < imgUrls.length; i++) {
            await prisma.productImage.create({
                data: {
                    url: imgUrls[i],
                    isCover: i === 0,
                    sortOrder: i,
                    variantId: variant.id,
                    entityType: "PRODUCT_VARIANT",
                    entityId: variant.id,
                },
            });
        }
    }

    return findById(product.id);
};

const update = async (id, productData) => {
    const existing = await prisma.product.findUnique({
        where: { id },
        include: { variants: true },
    });
    if (!existing) return null;

    const {
        title,
        description,
        price,
        size,
        condition,
        color,
        stock,
        brand,
        category,
        brandId,
        categoryId,
        sellerId,
        isActive,
        status,
    } = productData;

    const updateData = {};
    if (title && title !== existing.title) {
        updateData.title = title;
        updateData.slug = await generateUniqueSlug(title);
    }
    if (description !== undefined) updateData.description = description;
    if (isActive !== undefined) updateData.isActive = isActive;
    if (status !== undefined) updateData.status = status;
    if (brandId) updateData.brandId = brandId;
    if (categoryId) updateData.categoryId = categoryId;
    if (sellerId) updateData.sellerId = sellerId;

    if (brand && !brandId) {
        const brandSlug = brand.toLowerCase().replace(/[\s\W-]+/g, "-");
        const b = await prisma.brand.upsert({
            where: { slug: brandSlug },
            update: { name: brand },
            create: { name: brand, slug: brandSlug },
        });
        updateData.brandId = b.id;
    }

    if (category && !categoryId) {
        const catSlug = category.toLowerCase().replace(/[\s\W-]+/g, "-");
        const c = await prisma.category.upsert({
            where: { slug: catSlug },
            update: { name: category },
            create: { name: category, slug: catSlug },
        });
        updateData.categoryId = c.id;
    }

    await prisma.product.update({
        where: { id },
        data: updateData,
    });

    // Si se actualizan precio, talla o condición, actualizar la variante principal
    if (
        price !== undefined ||
        size !== undefined ||
        condition !== undefined ||
        color !== undefined ||
        stock !== undefined
    ) {
        const primaryVariant = existing.variants[0];
        if (primaryVariant) {
            const variantUpdate = {};
            if (price !== undefined) variantUpdate.price = parseFloat(price);
            if (size !== undefined) variantUpdate.size = size;
            if (condition !== undefined) variantUpdate.condition = condition;
            if (color !== undefined) variantUpdate.color = color;
            if (stock !== undefined) variantUpdate.stock = parseInt(stock, 10);

            await prisma.productVariant.update({
                where: { id: primaryVariant.id },
                data: variantUpdate,
            });
        }
    }

    return findById(id);
};

const patch = async (id, productData) => {
    return update(id, productData);
};

const softDelete = async id => {
    return handleNotFound(
        prisma.product.update({
            where: { id },
            data: { deletedAt: new Date() },
            include: productInclude,
        }),
    );
};

const restore = async id => {
    const result = await prisma.product.updateMany({
        where: { id, deletedAt: { not: null } },
        data: { deletedAt: null },
    });

    if (result.count === 0) return null;
    return findById(id);
};

const incrementVisits = async id => {
    return await handleNotFound(
        prisma.product.update({
            where: { id },
            data: { visits: { increment: 1 } },
            include: productInclude,
        }),
    );
};

module.exports = {
    findAll,
    findDeleted,
    findById,
    findBySlug,
    create,
    update,
    patch,
    softDelete,
    restore,
    incrementVisits,
    mapProduct,
    productInclude,
};
