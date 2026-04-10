import { Router } from 'express';
import { chatController } from '../controllers/chatController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.post('/', chatController.createChat);
router.get('/', chatController.getUserChats);
router.get('/:chatId', chatController.getChat);
router.put('/:chatId', chatController.updateChat);
router.delete('/:chatId', chatController.deleteChat);

export default router;
