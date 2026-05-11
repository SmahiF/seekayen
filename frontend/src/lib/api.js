import axios from 'axios'

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL,
    timeout: 10000,
})

// Recherche via Python API
export const searchProducts = async (q, wilaya = null) => {
    const { data } = await api.get('/api/search', {
        params: { q, wilaya }
    })
    return data.results
}

export default api
// src/lib/api.js
const API_URL = 'http://localhost:8000'


// ← AJOUTER CETTE FONCTION
export async function getCatalog(wilaya = '') {
    const params = new URLSearchParams({ q: '' })
    if (wilaya) params.append('wilaya', wilaya)
    const res = await fetch(`${API_URL}/api/search?${params}`)
    const data = await res.json()
    return data.results || []
}