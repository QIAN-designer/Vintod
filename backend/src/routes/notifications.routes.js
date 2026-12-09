const express = require('express');
const router = express.Router();
const { authenticateJWT } = require('../middlewares/auth.middleware');
const notificationsCtrl = require('../ctrls/notifications.ctrl');

router.use(authenticateJWT);

router.get('/', notificationsCtrl.getNotifications);
router.patch('/read-all', notificationsCtrl.markAllAsRead);
router.patch('/:id/read', notificationsCtrl.markAsRead);

module.exports = router;
