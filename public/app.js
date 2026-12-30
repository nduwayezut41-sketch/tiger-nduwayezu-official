
/* TIGER NDUWAYEZU OFFICIAL
   Application JavaScript
*/

const translations = {
  fr: {
    home: "Accueil",
    market: "Marketplace",
    chat: "Chat",
    account: "Compte",
    admin: "Administration"
  },
  en: {
    home: "Home",
    market: "Marketplace",
    chat: "Chat",
    account: "Account",
    admin: "Administration"
  },
  sw: {
    home: "Mwanzo",
    market: "Soko",
    chat: "Mazungumzo",
    account: "Akaunti",
    admin: "Usimamizi"
  },
  rn: {
    home: "Ahabanza",
    market: "Isoko",
    chat: "Ibiganiro",
    account: "Konti",
    admin: "Uburongozi"
  }
};

// LANGUAGE
const languageSelect = document.getElementById("lang");

if (languageSelect) {
  languageSelect.addEventListener("change", function () {
    const language = translations[this.value];

    if (!language) return;

    document.querySelectorAll("[data-i]").forEach(element => {
      const key = element.dataset.i;
      if (language[key]) element.textContent = language[key];
    });

    document.documentElement.lang = this.value;
  });
}

// SMOOTH NAVIGATION
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener("click", event => {
    const target = document.querySelector(link.getAttribute("href"));

    if (target) {
      event.preventDefault();
      target.scrollIntoView({ behavior: "smooth" });
    }
  });
});

// LOAD SUPABASE
function loadScript(source) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = source;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

async function startTiger() {
  const market = document.getElementById("market");

  if (!market) return;

  const heading = document.createElement("h3");
  heading.textContent = "Produits disponibles";
  market.appendChild(heading);

  const message = document.createElement("p");
  message.textContent = "Chargement des produits...";
  market.appendChild(message);

  try {
    await loadScript(
      "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"
    );

    await loadScript("supabase-config.js");

    if (!window.supabase) {
      throw new Error("Supabase n'est pas disponible.");
    }

    const db = window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_ANON_KEY
    );

    const { data, error } = await db
      .from("products")
      .select("id,name,description,price,currency,location,image_urls")
      .eq("status", "published")
      .order("created_at", { ascending: false });

    if (error) throw error;

    if (!data || data.length === 0) {
      message.textContent = "Aucun produit disponible pour le moment.";
      return;
    }

    message.remove();

    const grid = document.createElement("div");
    grid.className = "grid";

    data.forEach(product => {
      const card = document.createElement("article");
      card.className = "product-card";

      if (product.image_urls && product.image_urls.length) {
        const image = document.createElement("img");
        image.src = product.image_urls[0];
        image.alt = product.name;
        image.loading = "lazy";
        card.appendChild(image);
      }

      const name = document.createElement("h3");
      name.textContent = product.name;

      const description = document.createElement("p");
      description.textContent = product.description || "";

      const price = document.createElement("p");
      price.className = "price";
      price.textContent =
        `${product.price} ${product.currency || ""}`;

      const location = document.createElement("p");
      location.textContent = product.location || "";

      card.append(name, description, price, location);
      grid.appendChild(card);
    });

    market.appendChild(grid);

  } catch (error) {
    console.error("TIGER error:", error);
    message.textContent =
      "Connexion impossible. Vérifiez la configuration Supabase.";
  }
}

startTiger();
