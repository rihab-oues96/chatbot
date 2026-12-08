import { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import multer from 'multer';
import { adminController } from '../controllers/adminController';
import { authenticate, requireAdmin } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { knowledgeUpload, KNOWLEDGE_UPLOAD_MAX_FILES } from '../middleware/fileUpload';
import { HTTP_STATUS } from '../config/constants';

const router = Router();

router.use(authenticate, requireAdmin);

// Turns multer's limit errors into client errors instead of generic 500s.
const withUploadErrors = (upload: RequestHandler) => (req: Request, res: Response, next: NextFunction) => {
  upload(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === 'LIMIT_FILE_SIZE';
      next(
        new AppError(
          tooLarge ? HTTP_STATUS.PAYLOAD_TOO_LARGE : HTTP_STATUS.BAD_REQUEST,
          tooLarge
            ? 'Each file must be 25 MB or smaller'
            : `You can upload up to ${KNOWLEDGE_UPLOAD_MAX_FILES} files at a time`
        )
      );
      return;
    }

    next(error);
  });
};

// Knowledge base
router.get('/files', adminController.listKnowledgeFiles);
router.post('/files', withUploadErrors(knowledgeUpload.array('files', KNOWLEDGE_UPLOAD_MAX_FILES)), adminController.uploadKnowledgeFiles);
router.post('/sources/text', adminController.addTextSource);
router.post('/sources/url', adminController.addUrlSource);
router.patch('/files/:fileId', adminController.updateKnowledgeFile);
router.get('/files/:fileId/text', adminController.getKnowledgeFileText);
router.post('/files/:fileId/replace', withUploadErrors(knowledgeUpload.single('file')), adminController.replaceKnowledgeFile);
router.post('/files/:fileId/reprocess', adminController.reprocessKnowledgeFile);
router.delete('/files/:fileId', adminController.deleteKnowledgeFile);

// Questions the system could not answer
router.get('/questions', adminController.listQuestions);
router.post('/questions/:messageId/reviewed', adminController.markQuestionReviewed);

// Conversations
router.get('/chats', adminController.listChats);
router.get('/chats/:chatId', adminController.getChatTranscript);

export default router;
