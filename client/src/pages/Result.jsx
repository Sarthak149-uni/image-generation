import React, { useContext, useState, useRef, useEffect, useCallback } from 'react'
import axios from 'axios'
import { assets } from '../assets/assets'
import { AppContext } from '../context/AppContext'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'

const stylePresets = [
  { label: '🎨 Photorealistic', tag: 'photorealistic, 8k, ultra detailed, sharp focus' },
  { label: '🌸 Anime', tag: 'anime style, vibrant colors, Studio Ghibli' },
  { label: '🖼️ Oil Painting', tag: 'oil painting, classical art style, textured canvas' },
  { label: '🌆 Cyberpunk', tag: 'cyberpunk, neon lights, futuristic city, rain' },
  { label: '💧 Watercolor', tag: 'watercolor painting, soft pastel colors, artistic' },
  { label: '✏️ Sketch', tag: 'pencil sketch, black and white, detailed linework' },
  { label: '🚀 Sci-Fi', tag: 'science fiction, space, cinematic lighting, epic' },
  { label: '🏰 Fantasy', tag: 'fantasy art, magical, ethereal glow, detailed' },
]

const examplePrompts = [
  'A lone astronaut standing on Mars at golden hour, cinematic',
  'Enchanted forest with glowing mushrooms and fairies at night',
  'Futuristic Tokyo skyline with flying cars and neon signs',
  'Majestic dragon perched on a mountain peak at sunset',
]

const Result = () => {
  const [input, setInput] = useState('')
  const [exactText, setExactText] = useState('')
  const [referenceImage, setReferenceImage] = useState('')
  const [referencePreview, setReferencePreview] = useState('')
  const [referenceFileName, setReferenceFileName] = useState('')
  const [loading, setLoading] = useState(false)
  const [isImageLoaded, setIsImageLoaded] = useState(false)
  const [image, setImage] = useState(null)
  const [usedPrompt, setUsedPrompt] = useState('')
  const [copied, setCopied] = useState(false)
  const [qualitySteps, setQualitySteps] = useState(4)
  const [generationStage, setGenerationStage] = useState(0)

  const { generateImage, credit, token, backendUrl } = useContext(AppContext)

  useEffect(() => {
    if (!loading) { setGenerationStage(0); return }
    let stage = 0
    const interval = window.setInterval(() => {
      stage = Math.min(stage + 1, 2)
      setGenerationStage(stage)
    }, 5000)
    return () => window.clearInterval(interval)
  }, [loading])
  const navigate = useNavigate()
  const textareaRef = useRef(null)
  const referenceImageInputRef = useRef(null)
  const [historyItems, setHistoryItems] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [thumbnailUrls, setThumbnailUrls] = useState({})
  const [historySearch, setHistorySearch] = useState('')
  const [historyFilter, setHistoryFilter] = useState('all')
  const [selectedImages, setSelectedImages] = useState([])
  const [newCollectionName, setNewCollectionName] = useState('')
  const [collections, setCollections] = useState({})
  const [enhancingPrompt, setEnhancingPrompt] = useState(false)
  const [collectionSaving, setCollectionSaving] = useState(false)

  const loadHistory = useCallback(async () => {
    if (!token || !backendUrl) return
    setHistoryLoading(true)
    setHistoryError('')
    try {
      const { data } = await axios.get(backendUrl + '/api/image/history?limit=24', { headers: { token } })
      if (data.success) setHistoryItems(data.images || [])
    } catch (error) {
      setHistoryError(error.response?.data?.message || 'Could not load your saved images.')
    } finally {
      setHistoryLoading(false)
    }
  }, [token, backendUrl])

  useEffect(() => { loadHistory() }, [loadHistory])

  useEffect(() => {
    if (!token || !backendUrl) return
    let active = true
    axios.get(backendUrl + '/api/image/collections', { headers: { token } })
      .then(({ data }) => { if (active && data.success) setCollections(data.collections || {}) })
      .catch(error => setHistoryError(error.response?.data?.message || 'Could not load your cloud collections.'))
    return () => { active = false }
  }, [token, backendUrl])

  useEffect(() => {
    let active = true
    const loadThumbnails = async () => {
      const missing = historyItems.filter(item => !thumbnailUrls[item._id])
      if (!missing.length) return
      const loaded = {}
      await Promise.all(missing.map(async item => {
        try {
          const response = await axios.get(backendUrl + '/api/image/history/' + item._id + '/image', {
            headers: { token }, responseType: 'blob'
          })
          loaded[item._id] = URL.createObjectURL(response.data)
        } catch (error) {
          console.warn('Gallery thumbnail unavailable:', item._id)
        }
      }))
      if (active) setThumbnailUrls(current => ({ ...current, ...loaded }))
      else Object.values(loaded).forEach(URL.revokeObjectURL)
    }
    if (historyItems.length) loadThumbnails()
    return () => { active = false }
  }, [historyItems, token, backendUrl])


  const toggleFavorite = async (event, imageId) => {
    event.stopPropagation()
    try {
      const response = await axios.patch(backendUrl + '/api/image/history/' + imageId + '/favorite', {}, { headers: { token } })
      if (response.data.success) setHistoryItems(items => items.map(item => item._id === imageId ? { ...item, isFavorite: response.data.isFavorite } : item))
    } catch (error) {
      setHistoryError(error.response?.data?.message || 'Unable to update favorite.')
    }
  }

  const applyCustomCollection = async () => {
    const label = newCollectionName.trim()
    if (!label || label.length > 40 || !selectedImages.length) return
    const next = { ...collections }
    selectedImages.forEach(id => { next[id] = label })
    setCollections(next)
    setCollectionSaving(true)
    try {
      await axios.put(backendUrl + '/api/image/collections', { collections: next }, { headers: { token } })
      setSelectedImages([])
      setNewCollectionName('')
    } catch (error) {
      setHistoryError(error.response?.data?.message || 'Unable to save your collection.')
      setCollections(collections)
    } finally { setCollectionSaving(false) }
  }

  const saveCollection = async (imageId, collection) => {
    const next = { ...collections, [imageId]: collection }
    setCollections(next)
    setCollectionSaving(true)
    try {
      await axios.put(backendUrl + '/api/image/collections', { collections: next }, { headers: { token } })
    } catch (error) {
      setHistoryError(error.response?.data?.message || 'Unable to sync this collection.')
      setCollections(collections)
    } finally {
      setCollectionSaving(false)
    }
  }

  const enhancePrompt = async () => {
    const prompt = input.trim()
    if (!prompt || enhancingPrompt) return
    setEnhancingPrompt(true)
    try {
      const { data } = await axios.post(backendUrl + '/api/image/enhance-prompt', { prompt, exactText }, { headers: { token } })
      if (data.success && data.prompt) setInput(data.prompt)
    } catch (error) {
      setHistoryError(error.response?.data?.message || 'AI prompt enhancement is unavailable right now.')
    } finally {
      setEnhancingPrompt(false)
      textareaRef.current?.focus()
    }
  }

  const visibleHistory = historyItems.filter(item =>
    item.prompt.toLowerCase().includes(historySearch.toLowerCase()) &&
    (historyFilter === 'all' || item.isFavorite)
  )

  const toggleImageSelection = (event, id) => {
    event.stopPropagation()
    setSelectedImages(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id])
  }

  const downloadSelectedImages = () => {
    const chosen = historyItems.filter(item => selectedImages.includes(item._id))
    chosen.forEach((item, index) => {
      const url = thumbnailUrls[item._id]
      if (!url) return
      const link = document.createElement('a')
      link.href = url
      link.download = 'sentroxai-' + item._id + '.png'
      document.body.appendChild(link)
      link.click()
      link.remove()
    })
    setSelectedImages([])
  }

  const moveImageToTrash = async (event, id) => {
    event.stopPropagation()
    try {
      await axios.patch(backendUrl + '/api/image/history/' + id + '/trash', {}, { headers: { token } })
      setHistoryItems(items => items.filter(item => item._id !== id))
      setSelectedImages(items => items.filter(value => value !== id))
    } catch (error) {
      setHistoryError(error.response?.data?.message || 'Unable to move image to trash.')
    }
  }

  const openHistoryImage = async (imageId) => {
    try {
      const { data } = await axios.get(backendUrl + '/api/image/history/' + imageId, { headers: { token } })
      if (data.success && data.image) {
        setImage(data.image.imageData)
        setUsedPrompt(data.image.prompt)
        setInput(data.image.prompt)
        setIsImageLoaded(true)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
    } catch (error) {
      setHistoryError(error.response?.data?.message || 'Unable to open this saved image.')
    }
  }

  const handleReferenceImage = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setHistoryError('Please choose a JPG, PNG or WebP reference photo.')
      event.target.value = ''
      return
    }
    try {
      const bitmap = await createImageBitmap(file)
      const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      const context = canvas.getContext('2d')
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      bitmap.close()
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.84))
      if (!blob) throw new Error('Could not prepare this reference image.')
      if (blob.size > 2 * 1024 * 1024) throw new Error('Reference photo is too large. Choose a smaller image.')
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = () => reject(new Error('Could not read the reference photo.'))
        reader.readAsDataURL(blob)
      })
      setReferenceImage(dataUrl)
      setReferencePreview(URL.createObjectURL(blob))
      setReferenceFileName(file.name)
      setHistoryError('')
    } catch (error) {
      setHistoryError(error.message || 'Unable to prepare the reference image.')
    } finally {
      event.target.value = ''
    }
  }

  const clearReferenceImage = () => {
    if (referencePreview) URL.revokeObjectURL(referencePreview)
    setReferenceImage('')
    setReferencePreview('')
    setReferenceFileName('')
    if (referenceImageInputRef.current) referenceImageInputRef.current.value = ''
  }

  const onSubmitHandler = async (e) => {
    e?.preventDefault()
    if (!input.trim() || loading) return
    setLoading(true)
    const result = await generateImage(input, { qualitySteps, exactText, ...(referenceImage ? { referenceImage } : {}) })
    if (result) {
      setIsImageLoaded(true)
      setImage(result)
      setUsedPrompt(input)
      await loadHistory()
    }
    setLoading(false)
  }

  const handleStyleTag = (tag) => {
    const newInput = input.trim() ? `${input.trim()}, ${tag}` : tag
    setInput(newInput)
    textareaRef.current?.focus()
  }

  const handleExamplePrompt = (prompt) => {
    setInput(prompt)
    textareaRef.current?.focus()
  }

  const handleReset = () => {
    setIsImageLoaded(false)
    setImage(null)
    setInput('')
    setExactText('')
    setUsedPrompt('')
  }

  const copyPrompt = () => {
    navigator.clipboard.writeText(usedPrompt)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="min-h-[90vh] flex flex-col items-center justify-center px-4 py-10">

      {/* Header */}
      <motion.div
        className="text-center mb-10"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <div className="inline-flex items-center gap-2 bg-blue-50 border border-blue-100 text-blue-600 text-xs font-semibold px-4 py-1.5 rounded-full mb-4">
          <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse" />
          AI-Powered Generation
        </div>
        <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-3 leading-tight">
          Create Stunning Images
        </h1>
        <p className="text-gray-400 text-sm sm:text-base max-w-md mx-auto">
          Describe anything and watch our AI bring it to life in seconds
        </p>
      </motion.div>

      {/* Main Grid */}
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* LEFT — Image Panel */}
        <motion.div
          className="flex flex-col gap-4"
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
        >
          {/* Image Box */}
          <div
            className="relative bg-white rounded-2xl shadow-md border border-gray-100 overflow-hidden"
            style={{ aspectRatio: '1 / 1' }}
          >
            <AnimatePresence mode="wait">
              {loading ? (
                <motion.div
                  key="loading"
                  className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <div className="relative mb-5">
                    <div className="w-16 h-16 border-4 border-blue-200 rounded-full" />
                    <div className="absolute inset-0 w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
                  </div>
                  <p className="text-gray-700 font-semibold text-sm">{['Preparing your prompt…', 'Rendering your image…', 'Finalizing your artwork…'][generationStage]}</p>
                  <p className="text-gray-400 text-xs mt-1">Generation can take a little while. Please keep this page open.</p>
                  <div className="w-48 h-1.5 bg-gray-200 rounded-full mt-6 overflow-hidden">
                    <motion.div
                      className="h-full bg-gradient-to-r from-blue-500 to-purple-500 rounded-full"
                      initial={{ width: '0%' }}
                      animate={{ width: generationStage === 0 ? '28%' : generationStage === 1 ? '65%' : '88%' }}
                      transition={{ duration: 0.8, ease: 'easeOut' }}
                    />
                  </div>
                </motion.div>
              ) : isImageLoaded && image ? (
                <motion.div
                  key="image"
                  className="absolute inset-0"
                  initial={{ opacity: 0, scale: 1.04 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.5 }}
                >
                  <img
                    src={image}
                    alt="AI Generated"
                    className="w-full h-full object-cover"
                  />
                  {/* Hover overlay */}
                  <div className="absolute inset-0 bg-black/0 hover:bg-black/10 transition-all duration-300" />
                </motion.div>
              ) : (
                <motion.div
                  key="placeholder"
                  className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-gray-50 to-blue-50"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <div className="w-20 h-20 rounded-2xl bg-white shadow-sm flex items-center justify-center mb-4 border border-gray-100">
                    <img src={assets.logo_icon} alt="" className="w-10 opacity-30" />
                  </div>
                  <p className="text-gray-400 text-sm font-medium">Your image will appear here</p>
                  <p className="text-gray-300 text-xs mt-1">Write a prompt to get started</p>

                  {/* Example prompts */}
                  <div className="mt-6 px-6 w-full">
                    <p className="text-xs text-gray-300 text-center mb-2 uppercase tracking-wider">Try an example</p>
                    <div className="flex flex-col gap-1.5">
                      {examplePrompts.map((p, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => handleExamplePrompt(p)}
                          className="text-xs text-gray-400 hover:text-blue-500 hover:bg-blue-50 px-3 py-1.5 rounded-lg text-left transition-all truncate"
                        >
                          ↗ {p}
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Action Buttons — shown after image is generated */}
          <AnimatePresence>
            {isImageLoaded && (
              <motion.div
                className="flex gap-3"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
              >
                <a
                  href={image}
                  download="sentroxai-generated.png"
                  className="flex-1 flex items-center justify-center gap-2 bg-gray-900 text-white py-3 rounded-xl text-sm font-medium hover:bg-gray-700 active:scale-95 transition-all"
                >
                  <img src={assets.download_icon} alt="" className="w-4 invert" />
                  Download
                </a>
                <button
                  type="button"
                  onClick={copyPrompt}
                  className="flex-1 flex items-center justify-center gap-2 border border-gray-200 text-gray-600 py-3 rounded-xl text-sm font-medium hover:bg-gray-50 active:scale-95 transition-all"
                >
                  {copied ? '✓ Copied!' : '⎘ Copy Prompt'}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex-1 flex items-center justify-center gap-2 border border-blue-200 text-blue-600 py-3 rounded-xl text-sm font-medium hover:bg-blue-50 active:scale-95 transition-all"
                >
                  ↺ New Image
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Used Prompt display */}
          <AnimatePresence>
            {isImageLoaded && usedPrompt && (
              <motion.div
                className="bg-gray-50 rounded-xl p-4 border border-gray-100"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
              >
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5">Prompt Used</p>
                <p className="text-sm text-gray-600 leading-relaxed">{usedPrompt}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* RIGHT — Controls Panel */}
        <motion.form
          onSubmit={onSubmitHandler}
          className="flex flex-col gap-4"
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
          {/* Prompt Input Card */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              Describe your image
            </label>
            <textarea
              ref={textareaRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="A futuristic city at sunset with flying cars, neon reflections on wet streets, cinematic..."
              rows={6}
              disabled={loading}
              className="w-full resize-none outline-none text-sm text-gray-700 placeholder-gray-300 leading-relaxed disabled:opacity-50"
              onKeyDown={e => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) onSubmitHandler(e)
              }}
            />
            <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-50">
              <span className="text-xs text-gray-300">{input.length} chars · Ctrl+Enter to generate</span>
              <button
                type="button"
                onClick={() => setInput('')}
                className="text-xs text-gray-300 hover:text-red-400 transition-colors"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <label className="mb-2 block text-sm font-semibold text-gray-700">Exact text / names to appear in the image</label>
            <input
              value={exactText}
              onChange={e => setExactText(e.target.value)}
              placeholder="Example: Tanishk Weds Tanya"
              maxLength={160}
              disabled={loading}
              className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm text-gray-700 outline-none focus:border-blue-400 disabled:opacity-50"
            />
            <p className="mt-2 text-xs text-gray-400">Enter names, dates or wording separately so the prompt enhancer can preserve them. AI image models may still misspell text; proofread important invitation wording.</p>
          </div>

          <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
            <div className="mb-2 flex items-center justify-between gap-3">
              <label className="text-sm font-semibold text-gray-700">Reference photo (optional)</label>
              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-700">Identity reference</span>
            </div>
            <p className="mb-3 text-xs leading-relaxed text-gray-500">Upload a clear photo of the person you want to keep recognizable. Reference mode uses FLUX.2 Klein with image guidance instead of text-only generation.</p>
            <input ref={referenceImageInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={handleReferenceImage} disabled={loading} className="hidden" />
            {referencePreview ? (
              <div className="flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50 p-2">
                <img src={referencePreview} alt="Reference photo preview" className="h-20 w-20 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-gray-700">{referenceFileName || 'Reference photo selected'}</p>
                  <p className="mt-1 text-[11px] text-green-600">Ready for reference generation</p>
                  <button type="button" onClick={clearReferenceImage} disabled={loading} className="mt-2 text-xs font-semibold text-rose-600">Remove photo</button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => referenceImageInputRef.current?.click()} disabled={loading} className="w-full rounded-xl border border-dashed border-blue-300 bg-blue-50/50 px-4 py-5 text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50">＋ Upload reference photo</button>
            )}
            <p className="mt-2 text-[11px] text-gray-400">JPG, PNG or WebP. Resized privately in your browser to fit the model's 512 × 512 reference limit. Use photos you have permission to use.</p>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-gray-700">Prompt tools</p>
              <span className="text-xs text-gray-400">AI-assisted</span>
            </div>
            <button
              type="button"
              onClick={enhancePrompt}
              disabled={!input.trim() || enhancingPrompt || loading}
              className="w-full rounded-xl border border-purple-200 bg-purple-50 px-4 py-3 text-sm font-semibold text-purple-700 transition hover:bg-purple-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {enhancingPrompt ? '✨ Enhancing your prompt…' : '✨ Enhance prompt with AI'}
            </button>
            <p className="mt-2 text-xs text-gray-400">Improves composition and detail without using an image-generation credit.</p>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="mb-3 text-sm font-semibold text-gray-700">Style presets</p>
            <div className="flex flex-wrap gap-2">
              {stylePresets.map(preset => (
                <button key={preset.label} type="button" onClick={() => handleStyleTag(preset.tag)} disabled={loading}
                  className="rounded-full border border-gray-200 px-3 py-2 text-xs text-gray-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50">
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="mb-1 text-sm font-semibold text-gray-700">Generation quality</p>
            <p className="mb-3 text-xs text-gray-400">Choose the FLUX.1 Schnell inference steps. Reference-photo mode uses FLUX.2 Klein (fixed 4 steps).</p>
            <div className="grid grid-cols-3 gap-2">
              {[[2, 'Fast', 'Quick drafts'], [4, 'Balanced', 'Recommended'], [8, 'Detailed', 'More refinement']].map(([steps, label, hint]) => (
                <button key={steps} type="button" onClick={() => setQualitySteps(steps)} disabled={loading} className={'rounded-xl border px-2 py-3 text-xs transition ' + (qualitySteps === steps ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600 hover:border-blue-300')}>
                  <span className="block font-bold">{label}</span>
                  <span className="mt-1 block text-[10px] opacity-70">{hint}</span>
                  <span className="mt-1 block text-[10px] opacity-70">{steps} steps</span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-gray-400">With a reference photo, SentroxAI switches to FLUX.2 Klein and uses the uploaded photo as visual guidance.</p>
          </div>

          {/* Credits Info */}
          <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-2xl border border-blue-100 p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-white rounded-xl flex items-center justify-center shadow-sm">
                <img src={assets.credit_star} alt="" className="w-5" />
              </div>
              <div>
                <p className="text-xs text-gray-400">Credits remaining</p>
                <p className="text-base font-bold text-gray-800">{credit !== false ? credit : '—'}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/buy')}
              className="text-xs bg-white text-blue-600 font-semibold px-4 py-2 rounded-xl border border-blue-100 hover:bg-blue-600 hover:text-white transition-all active:scale-95"
            >
              Buy Credits →
            </button>
          </div>

          {/* Generate Button */}
          <motion.button
            type="submit"
            disabled={loading || !input.trim()}
            className="w-full bg-gradient-to-r from-blue-600 to-purple-600 text-white py-4 rounded-2xl text-sm font-semibold shadow-lg hover:shadow-xl hover:from-blue-700 hover:to-purple-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
            whileTap={{ scale: 0.98 }}
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Generating...
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                ✦ Generate Image
              </span>
            )}
          </motion.button>

          {/* Tips */}
          <div className="bg-amber-50 border border-amber-100 rounded-xl p-4">
            <p className="text-xs font-semibold text-amber-700 mb-2">💡 Tips for better results</p>
            <ul className="text-xs text-amber-600 space-y-1 list-disc list-inside">
              <li>Be descriptive — mention lighting, mood, style</li>
              <li>Use style presets to refine the look</li>
              <li>Add "cinematic", "4k", "detailed" for quality</li>
            </ul>
          </div>

        </motion.form>
      </div>

      <section id="image-history" className="w-full max-w-5xl mt-16 mb-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600 mb-2">Your creative library</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">Recent generations</h2>
            <p className="text-sm text-gray-500 mt-1">Your saved images are private to your account.</p>
          </div>
          <button type="button" onClick={loadHistory} disabled={historyLoading}
            className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-600 hover:border-blue-300 hover:text-blue-600 disabled:opacity-50">
            {historyLoading ? 'Refreshing…' : '↻ Refresh gallery'}
          </button>
        </div>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <input value={newCollectionName} onChange={event => setNewCollectionName(event.target.value)} maxLength={40} placeholder="New collection name" className="min-w-[180px] flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-400" />
          <button type="button" onClick={applyCustomCollection} disabled={!newCollectionName.trim() || !selectedImages.length || collectionSaving} className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-700 disabled:opacity-40">Apply to selected ({selectedImages.length})</button>
          <button type="button" onClick={() => setSelectedImages(visibleHistory.map(item => item._id))} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-600 hover:border-blue-300">Select visible</button>
          <button type="button" onClick={() => setSelectedImages([])} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-600">Clear selection</button>
          <button type="button" onClick={downloadSelectedImages} disabled={!selectedImages.length} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">Download selected ({selectedImages.length})</button>
        </div>
        <div className="mb-5 flex flex-col gap-3 sm:flex-row">
          <input value={historySearch} onChange={e => setHistorySearch(e.target.value)} placeholder="Search your prompts..." className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-400" />
          <div className="flex gap-2">
            <button type="button" onClick={() => setHistoryFilter('all')} className={'rounded-xl px-4 py-2 text-sm font-semibold ' + (historyFilter === 'all' ? 'bg-blue-600 text-white' : 'border border-gray-200 bg-white text-gray-600')}>All</button>
            <button type="button" onClick={() => setHistoryFilter('favorites')} className={'rounded-xl px-4 py-2 text-sm font-semibold ' + (historyFilter === 'favorites' ? 'bg-blue-600 text-white' : 'border border-gray-200 bg-white text-gray-600')}>♥ Favorites</button>
          </div>
        </div>
        {collectionSaving && <p className="mb-3 text-xs text-blue-600">Syncing collections to your account…</p>}
        {historyError && <p role="status" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{historyError}</p>}
        {historyLoading && visibleHistory.length === 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, index) => <div key={index} className="aspect-square rounded-2xl bg-gray-100 animate-pulse" />)}
          </div>
        ) : historyItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-200 bg-white/70 px-6 py-12 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-2xl">✦</div>
            <h3 className="font-semibold text-gray-800">Your gallery is waiting</h3>
            <p className="mt-1 text-sm text-gray-500">Images you generate will appear here automatically.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {visibleHistory.map((item) => (
              <button key={item._id} type="button" onClick={() => openHistoryImage(item._id)}
                className="group relative overflow-hidden rounded-2xl border border-gray-200 bg-white text-left shadow-sm transition-all hover:-translate-y-1 hover:border-blue-300 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                <div className="relative aspect-square overflow-hidden bg-gradient-to-br from-blue-50 to-violet-50">
                  {thumbnailUrls[item._id] ? <img src={thumbnailUrls[item._id]} alt={item.prompt} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" /> : <div className="flex h-full items-center justify-center text-3xl text-blue-300">▧</div>}
                  <button type="button" aria-label={item.isFavorite ? 'Remove from favorites' : 'Add to favorites'} onClick={event => toggleFavorite(event, item._id)} className="absolute right-2 top-2 rounded-full bg-black/55 px-2.5 py-1.5 text-lg text-white backdrop-blur hover:bg-black/75">{item.isFavorite ? '♥' : '♡'}</button>
                  <button type="button" aria-label={selectedImages.includes(item._id) ? 'Deselect image' : 'Select image for download'} onClick={event => toggleImageSelection(event, item._id)} className={'absolute left-2 top-2 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white backdrop-blur ' + (selectedImages.includes(item._id) ? 'bg-blue-600' : 'bg-black/55')}>{selectedImages.includes(item._id) ? '✓' : 'Select'}</button>
                </div>
                <div className="p-3">
                  <p className="line-clamp-2 min-h-10 text-xs font-medium leading-5 text-gray-700">{item.prompt}</p>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-gray-400">
                    <span>{item.provider || 'AI generated'}</span>
                    <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                  </div>
                  <button type="button" onClick={event => moveImageToTrash(event, item._id)} className="mt-2 w-full rounded-lg border border-rose-100 px-2 py-1.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50">Move to trash</button>
                  <select aria-label="Assign collection" value={collections[item._id] || 'Unsorted'} onClick={event => event.stopPropagation()} onChange={event => saveCollection(item._id, event.target.value)} className="mt-2 w-full rounded-lg border border-gray-100 bg-gray-50 px-2 py-1.5 text-[11px] text-gray-600">
                    {Array.from(new Set(['Unsorted', 'Concepts', 'Final picks', 'Inspiration', ...Object.values(collections)])).map(name => <option key={name}>{name}</option>)}
                  </select>
                  <span className="mt-2 block text-[11px] font-semibold text-blue-600">Open prompt to regenerate ↗</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export default Result
