import express from 'express'
import { generateImage, listMyImageHistory, getMyHistoryImage, getMyHistoryImageFile, toggleMyHistoryFavorite, enhanceImagePrompt, getMyCollections, saveMyCollections, trashMyHistoryImage, listMyTrash, restoreMyHistoryImage, getMyWorkspaceStats } from '../controllers/imageController.js'
import authUser from '../middlewares/auth.js'

const imageRouter = express.Router()

imageRouter.post('/generate-image', authUser, generateImage)
imageRouter.post('/enhance-prompt', authUser, enhanceImagePrompt)
imageRouter.get('/collections', authUser, getMyCollections)
imageRouter.put('/collections', authUser, saveMyCollections)
imageRouter.get('/workspace-stats', authUser, getMyWorkspaceStats)
imageRouter.get('/trash', authUser, listMyTrash)
imageRouter.patch('/history/:imageId/trash', authUser, trashMyHistoryImage)
imageRouter.patch('/trash/:imageId/restore', authUser, restoreMyHistoryImage)
imageRouter.get('/history', authUser, listMyImageHistory)
imageRouter.get('/history/:imageId', authUser, getMyHistoryImage)
imageRouter.get('/history/:imageId/image', authUser, getMyHistoryImageFile)
imageRouter.patch('/history/:imageId/favorite', authUser, toggleMyHistoryFavorite)

export default imageRouter