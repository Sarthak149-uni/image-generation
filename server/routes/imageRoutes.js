import express from 'express'
import { generateImage, listMyImageHistory, getMyHistoryImage, getMyHistoryImageFile, toggleMyHistoryFavorite } from '../controllers/imageController.js'
import authUser from '../middlewares/auth.js'

const imageRouter = express.Router()

imageRouter.post('/generate-image', authUser, generateImage)
imageRouter.get('/history', authUser, listMyImageHistory)
imageRouter.get('/history/:imageId', authUser, getMyHistoryImage)
imageRouter.get('/history/:imageId/image', authUser, getMyHistoryImageFile)
imageRouter.patch('/history/:imageId/favorite', authUser, toggleMyHistoryFavorite)

export default imageRouter