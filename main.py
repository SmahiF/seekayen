from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from supabase import create_client, ClientOptions
from config import SUPABASE_URL, SUPABASE_KEY, FRONTEND_URL
import httpx
from fuzzywuzzy import fuzz
from dotenv import load_dotenv
from PIL import Image
import io

# Charger les variables d'environnement
load_dotenv()

# Client HTTP sans vérification SSL
http_client = httpx.Client(verify=False)

# Initialiser FastAPI
app = FastAPI(title="Pfe Stock App", version="1.0.0")

# Connexion Supabase
supabase = create_client(
    SUPABASE_URL,
    SUPABASE_KEY,
    options=ClientOptions(httpx_client=http_client)
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Chargement du modèle BLIP au démarrage ──
print("🔄 Chargement du modèle BLIP (première fois = téléchargement ~1GB)...")
from transformers import BlipProcessor, BlipForConditionalGeneration
blip_processor = BlipProcessor.from_pretrained("Salesforce/blip-image-captioning-base")
blip_model = BlipForConditionalGeneration.from_pretrained("Salesforce/blip-image-captioning-base")
print("✅ Modèle BLIP chargé et prêt !")


# ── Route test ──
@app.get("/")
async def root():
    return {"status": "Seekayan API ✅"}


# ── Route recherche FUZZY SEARCH ──
@app.get("/api/search")
async def search(q: str = "", wilaya: str = None):
    try:
        result = supabase.table("produits")\
            .select("*, boutique:boutiques(*)")\
            .gt("quantite", 0)\
            .execute()

        produits = result.data

        if wilaya:
            produits = [p for p in produits
                        if p.get("boutique", {}).get("wilaya") == wilaya]

        if not q:
            return {"results": produits, "count": len(produits)}

        scored_products = []
        for p in produits:
            search_text = f"{p.get('nom', '')} {p.get('marque', '')} {p.get('categorie', '')} {p.get('description', '')}".lower()
            score = fuzz.partial_ratio(q.lower(), search_text)
            if score >= 60:
                p['_search_score'] = score
                scored_products.append(p)

        scored_products.sort(key=lambda x: x['_search_score'], reverse=True)

        if scored_products:
            print(f"🔍 Recherche '{q}' → {len(scored_products)} résultats")

        return {"results": scored_products, "count": len(scored_products)}

    except Exception as e:
        print(f"❌ Erreur recherche: {str(e)}")
        return {"error": str(e), "results": []}


# ── Route recherche par IMAGE (BLIP local) ──
@app.post("/api/search-by-image")
async def search_by_image(file: UploadFile = File(...)):
    try:
        print("📸 Début recherche par image...")

        image_content = await file.read()
        print(f"📸 Image reçue : {len(image_content)} bytes")

        # Convertir bytes → image PIL
        image = Image.open(io.BytesIO(image_content)).convert("RGB")

        # Générer description avec BLIP local
        inputs = blip_processor(image, return_tensors="pt", padding=True, truncation=True)
        output = blip_model.generate(**inputs, max_new_tokens=50)
        extracted_text = blip_processor.decode(output[0], skip_special_tokens=True)

        print(f"✅ Texte extrait: '{extracted_text}'")

        if not extracted_text:
            return {
                "recognized_text": "",
                "products": [],
                "error": "Impossible de reconnaître le produit"
            }

        # Recherche fuzzy dans Supabase
        supabase_result = supabase.table("produits").select(
            "*, boutique:boutiques(*)"
        ).gt("quantite", 0).execute()

        produits = supabase_result.data
        print(f"📦 {len(produits)} produits en base")

        scored_products = []
        for p in produits:
            search_text = f"{p.get('nom', '')} {p.get('marque', '')} {p.get('categorie', '')}".lower()
            score = fuzz.partial_ratio(extracted_text.lower(), search_text)
            if score >= 40:
                p['_search_score'] = score
                scored_products.append(p)

        scored_products.sort(key=lambda x: x['_search_score'], reverse=True)
        print(f"✅ {len(scored_products)} produits trouvés")

        return {
            "recognized_text": extracted_text,
            "products": scored_products[:20],
            "source": "blip_local"
        }

    except Exception as e:
        print(f"❌ Erreur: {str(e)}")
        import traceback
        traceback.print_exc()
        return {
            "error": f"Erreur serveur: {str(e)}",
            "recognized_text": "",
            "products": []
        }


# ── Route boutiques GET ──
@app.get("/api/boutiques")
async def get_boutiques():
    try:
        result = supabase.table("boutiques")\
            .select("*")\
            .eq("actif", True)\
            .execute()
        return {"boutiques": result.data}
    except Exception as e:
        return {"error": str(e), "boutiques": []}


# ── Route inscription boutique POST ──
@app.post("/api/boutiques")
async def create_boutique(boutique: dict):
    try:
        print(f"📝 Nouvelle demande boutique: {boutique.get('nom')}")

        existing = supabase.table("boutiques")\
            .select("id, email, statut")\
            .eq("email", boutique.get("email"))\
            .execute()

        if existing.data and len(existing.data) > 0:
            existing_boutique = existing.data[0]
            return {
                "success": False,
                "error": f"Email déjà utilisé (Statut: {existing_boutique.get('statut')})"
            }

        data = {
            "nom": boutique.get("nom"),
            "email": boutique.get("email"),
            "password": boutique.get("password"),
            "telephone": boutique.get("telephone"),
            "whatsapp": boutique.get("whatsapp", boutique.get("telephone")),
            "adresse": boutique.get("adresse"),
            "wilaya": boutique.get("wilaya"),
            "commune": boutique.get("commune"),
            "latitude": boutique.get("latitude"),
            "longitude": boutique.get("longitude"),
            "statut": "en_attente",
            "actif": False
        }

        result = supabase.table("boutiques").insert(data).execute()
        print(f"✅ Boutique créée: {result.data}")

        return {
            "success": True,
            "message": "Demande d'inscription envoyée avec succès !",
            "data": result.data
        }

    except Exception as e:
        print(f"❌ Erreur création boutique: {str(e)}")
        import traceback
        traceback.print_exc()
        return {
            "success": False,
            "error": str(e)
        }


# ── Lancement ──
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)