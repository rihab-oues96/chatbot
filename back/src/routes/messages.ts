import { Router } from 'express';
import { messageController } from '../controllers/messageController';
import { authenticate } from '../middleware/auth';
import { messageUpload } from '../middleware/fileUpload';

const router = Router();

router.use(authenticate);

router.post('/', messageUpload.single('attachment'), messageController.sendMessage);
router.get('/:chatId', messageController.getChatMessages);
router.put('/:messageId/feedback', messageController.setFeedback);
router.delete('/:messageId', messageController.deleteMessage);

export default router;
