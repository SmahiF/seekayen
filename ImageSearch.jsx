import { useState } from 'react'
import ProductCard from '../components/ProductCard'

export default function ImageSearch() {
    const [selectedImage, setSelectedImage] = useState(null)
    const [preview, setPreview] = useState(null)
    const [loading, setLoading] = useState(false)
    const [results, setResults] = useState([])
    const [recognizedText, setRecognizedText] = useState('')
    const [error, setError] = useState('')

    const handleImageSelect = (e) => {
        const file = e.target.files[0]
        if (file) {
            setSelectedImage(file)
            setPreview(URL.createObjectURL(file))
            setError('')
            setResults([])
            setRecognizedText('')
        }
    }

    const handleSearch = async () => {
        if (!selectedImage) {
            alert('Veuillez sélectionner une image')
            return
        }

        setLoading(true)
        setError('')

        try {
            const formData = new FormData()
            formData.append('file', selectedImage)

            const response = await fetch('http://localhost:8000/api/search-by-image', {
                method: 'POST',
                body: formData
            })

            const data = await response.json()

            if (data.error) {
                setError(data.error)
                setResults([])
            } else {
                setRecognizedText(data.recognized_text || '')
                setResults(data.products || [])
            }

        } catch (error) {
            console.error('Erreur:', error)
            setError('Erreur de connexion. Vérifiez que le backend est lancé.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-purple-50 to-pink-50 py-12 px-4">
            <div className="max-w-4xl mx-auto">

                <div className="text-center mb-8">
                    <a href="/" className="text-blue-600 hover:underline mb-4 inline-block">
                        ← Retour à l'accueil
                    </a>
                    <h1 className="text-4xl font-bold mb-2">
                        📷 Recherche par Image
                    </h1>
                    <p className="text-gray-600">
                        Prenez une photo du produit que vous cherchez
                    </p>
                </div>

                <div className="bg-white rounded-2xl shadow-xl border-2 p-8 mb-6">
                    {preview ? (
                        <div className="text-center">
                            <img
                                src={preview}
                                alt="Preview"
                                className="max-h-96 mx-auto rounded-xl shadow-lg mb-4 border"
                            />
                            <button
                                onClick={() => {
                                    setPreview(null)
                                    setSelectedImage(null)
                                    setResults([])
                                    setRecognizedText('')
                                    setError('')
                                }}
                                className="text-red-600 hover:underline font-medium"
                            >
                                ❌ Changer l'image
                            </button>
                        </div>
                    ) : (
                        <label className="cursor-pointer block text-center">
                            <div className="border-2 border-dashed border-purple-300 rounded-xl p-12 hover:border-purple-500 transition">
                                <div className="text-8xl mb-4">📸</div>
                                <p className="text-xl font-semibold text-gray-800 mb-2">
                                    Cliquez pour sélectionner une photo
                                </p>
                                <p className="text-gray-500 mb-6">
                                    ou prenez une photo avec votre caméra
                                </p>
                                <input
                                    type="file"
                                    accept="image/*"
                                    capture="environment"
                                    onChange={handleImageSelect}
                                    className="hidden"
                                />
                                <span className="inline-block bg-gradient-to-r from-purple-600 to-pink-600 text-white px-8 py-4 rounded-xl font-bold text-lg shadow-lg hover:shadow-xl transition">
                                    📁 Choisir une photo
                                </span>
                            </div>
                        </label>
                    )}
                </div>

                {preview && (
                    <button
                        onClick={handleSearch}
                        disabled={loading}
                        className="w-full bg-gradient-to-r from-green-600 to-emerald-600 text-white py-5 rounded-xl font-bold text-xl hover:from-green-700 hover:to-emerald-700 disabled:from-gray-400 disabled:to-gray-500 shadow-lg hover:shadow-xl transition mb-6"
                    >
                        {loading ? (
                            <span className="flex items-center justify-center gap-2">
                                <span className="animate-spin">🔄</span>
                                Reconnaissance en cours...
                            </span>
                        ) : (
                            '🔍 Rechercher ce produit'
                        )}
                    </button>
                )}

                {error && (
                    <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 mb-6">
                        <p className="text-red-800 font-semibold">
                            ❌ {error}
                        </p>
                    </div>
                )}

                {recognizedText && (
                    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-xl p-6 mb-6 shadow-md">
                        <p className="text-sm text-blue-600 font-semibold mb-2 uppercase tracking-wide">
                            ✨ Produit reconnu
                        </p>
                        <p className="text-2xl font-bold text-blue-900">
                            {recognizedText}
                        </p>
                    </div>
                )}

                {results.length > 0 && (
                    <div>
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-3xl font-bold">
                                Résultats
                            </h2>
                            <span className="bg-green-100 text-green-700 px-4 py-2 rounded-full font-bold">
                                {results.length} produit{results.length > 1 ? 's' : ''} trouvé{results.length > 1 ? 's' : ''}
                            </span>
                        </div>

                        {results.map(p => (
                            <ProductCard key={p.id} product={p} />
                        ))}
                    </div>
                )}

                {results.length === 0 && recognizedText && !loading && !error && (
                    <div className="text-center py-16 bg-white rounded-2xl shadow-lg">
                        <div className="text-6xl mb-4">😔</div>
                        <h3 className="text-2xl font-bold text-gray-800 mb-2">
                            Aucun produit trouvé
                        </h3>
                        <p className="text-gray-600 mb-6">
                            pour "{recognizedText}"
                        </p>
                        <button
                            onClick={() => {
                                setPreview(null)
                                setSelectedImage(null)
                                setResults([])
                                setRecognizedText('')
                            }}
                            className="bg-blue-600 text-white px-6 py-3 rounded-xl font-semibold hover:bg-blue-700"
                        >
                            Essayer avec une autre photo
                        </button>
                    </div>
                )}

                {!preview && (
                    <div className="mt-8 bg-white rounded-xl p-6 shadow-md">
                        <h3 className="font-bold text-lg mb-4">💡 Conseils pour de meilleurs résultats :</h3>
                        <ul className="space-y-2 text-gray-700">
                            <li>✅ Prenez une photo claire du produit</li>
                            <li>✅ Assurez-vous que le produit est bien visible</li>
                            <li>✅ Évitez les photos floues ou sombres</li>
                            <li>✅ Centrez le produit dans l'image</li>
                        </ul>
                    </div>
                )}

            </div>
        </div>
    )
}