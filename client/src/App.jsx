import React, { useContext } from 'react'
import { Routes, Route } from 'react-router-dom'

import Home from './pages/Home'
import Result from './pages/Result'
import BuyCredit from './pages/BuyCredit'
import Navbar from './components/Navbar'
import Footer from './components/Footer'

import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Login from './components/Login'
import { AppContext } from './context/AppContext'
import AdminBilling from './pages/AdminBilling'
import Workspace from './pages/Workspace'
const App = () => {

  const { showLogin, theme } = useContext(AppContext)

  return (
    <div className={`app-shell px-4 sm:px-10 md:px-14 lg:px-28 min-h-screen theme-${theme}`}>
      <ToastContainer position='bottom-right' theme={theme} />
      <Navbar />
      {showLogin && <Login />}
      <Routes>
        <Route path='/' element={<Home />} />
        <Route path='/result' element={<Result />} />
        <Route path='/buy' element={<BuyCredit />} />
        <Route path='/admin' element={<AdminBilling />} />
        <Route path='/workspace' element={<Workspace />} />
      </Routes>
      <Footer />
    </div>
  )
}

export default App