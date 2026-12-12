import express from 'express'
import { generateImage, listMyImageHistory, getMyHistoryImage } from '../controllers/imageController.js'
import authUser from '../middlewares/auth.js'

const imageRouter = express.Router()

imageRouter.post('/generate-image', authUser, generateImage)
imageRouter.get('/history', authUser, listMyImageHistory)
imageRouter.get('/history/:imageId', authUser, getMyHistoryImage)

export default imageRouter