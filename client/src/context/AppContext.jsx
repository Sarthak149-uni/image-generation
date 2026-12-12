import { createContext, useEffect, useState } from "react";
import axios from 'axios'
import { toast } from 'react-toastify'
import { useNavigate } from "react-router-dom";

export const AppContext = createContext()

const AppContextProvider = (props) => {

    const [showLogin, setShowLogin] = useState(false)
    const [token, setToken] = useState(localStorage.getItem('token'))
    const [user, setUser] = useState(null)
    const [isAdmin, setIsAdmin] = useState(false)
    const [theme, setTheme] = useState(() => {
        const savedTheme = localStorage.getItem('sentrox-theme')
        return savedTheme === 'dark' ? 'dark' : 'light'
    })

    const toggleTheme = () => {
        setTheme(current => current === 'dark' ? 'light' : 'dark')
    }

    const [credit, setCredit] = useState(false)

    const backendUrl = import.meta.env.VITE_BACKEND_URL
    const navigate = useNavigate()

    useEffect(() => {
        document.documentElement.dataset.theme = theme
        localStorage.setItem('sentrox-theme', theme)
        document.documentElement.style.colorScheme = theme
    }, [theme])

    const loadCreditsData = async () => {
        try {

            const { data } = await axios.get(backendUrl + '/api/user/credits', { headers: { token } })
            if (data.success) {
                setCredit(data.credits)
                setUser(data.user)
                setIsAdmin(Boolean(data.isAdmin))
            }

        } catch (error) {
            console.log(error)
            toast.error(error.message)
        }
    }

    const generateImage = async (prompt, settings = {}) => {
        try {

            const { data } = await axios.post(backendUrl + '/api/image/generate-image', { prompt, ...settings }, { headers: { token } })

            if (data.success) {
                loadCreditsData()
                return data.resultImage
            } else {
                toast.error(data.message)
                loadCreditsData()
                if (data.creditBalance === 0) {
                    navigate('/buy')
                }
            }

        } catch (error) {
            toast.error(error.message)
        }
    }

    const logout = () => {
        localStorage.removeItem('token')
        setToken('')
        setUser(null)
        setIsAdmin(false)
    }

    useEffect(()=>{
        if (token) {
            loadCreditsData()
        }
    },[token])

    const value = {
        token, setToken,
        user, setUser,
        isAdmin,
        theme, toggleTheme,
        showLogin, setShowLogin,
        credit, setCredit,
        loadCreditsData,
        backendUrl,
        generateImage,
        logout
    }

    return (
        <AppContext.Provider value={value}>
            {props.children}
        </AppContext.Provider>
    )

}

export default AppContextProvider