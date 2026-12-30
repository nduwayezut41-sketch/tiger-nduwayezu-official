/* TIGER NDUWAYEZU OFFICIAL
   AUTHENTICATION + MARKETPLACE + PRIVATE CHAT
*/

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const el = id => document.getElementById(id);

function status(id, message, error = false) {
  const node = el(id);
  if (!node) return;

  node.textContent = message;
  node.style.color = error ? "#ff7777" : "#d6ad45";
}

// 1. CREATE ACCOUNT
el("signupForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  status("signupStatus", "Création du compte...");

  const fullName = el("signupName").value.trim();
  const phone = el("signupPhone").value.trim();
  const email = el("signupEmail").value.trim();
  const password = el("signupPassword").value;

  const { data, error } = await db.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        phone: phone
      }
    }
  });

  if (error) {
    status("signupStatus", error.message, true);
    return;
  }

  status(
    "signupStatus",
    data.session
      ? "Compte créé avec succès. Vous êtes connecté."
      : "Compte créé. Vérifiez votre e-mail pour confirmer votre inscription."
  );

  el("signupForm").reset();
  await updateAccount();
});

// 2. LOGIN
el("loginForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  status("loginStatus", "Connexion...");

  const email = el("loginEmail").value.trim();
  const password = el("loginPassword").value;

  const { error } = await db.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    status("loginStatus", error.message, true);
    return;
  }

  status("loginStatus", "Connexion réussie.");

  el("loginForm").reset();

  await updateAccount();
  await loadProducts();
});

// 3. ACCOUNT DISPLAY
async function updateAccount() {
  const { data, error } = await db.auth.getUser();

  if (error) {
    status("adminStatus", error.message, true);
    return;
  }

  const user = data.user;

  if (el("userPanel")) {
    el("userPanel").hidden = !user;
  }

  if (user) {
    if (el("userEmail")) {
      el("userEmail").textContent = user.email;
    }

    status(
      "adminStatus",
      "Compte connecté. Vérification des autorisations..."
    );

    await checkRole(user.id);
  } else {
    status(
      "adminStatus",
      "Connectez-vous pour accéder aux fonctions autorisées."
    );
  }
}

// 4. LOGOUT
el("logoutButton")?.addEventListener("click", async () => {
  const { error } = await db.auth.signOut();

  if (error) {
    alert(error.message);
    return;
  }

  await updateAccount();
  await loadProducts();

  status("loginStatus", "Vous êtes déconnecté.");
});

// 5. CHECK USER ROLE
async function checkRole(userId) {
  const { data, error } = await db
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    status("adminStatus", "Impossible de vérifier le rôle.", true);
    return;
  }

  const role = data?.role || "user";

  if (["owner", "admin", "moderator"].includes(role)) {
    status("adminStatus", "Rôle actuel : " + role);
  } else {
    status(
      "adminStatus",
      "Votre compte est un compte utilisateur standard."
    );
  }
}

// 6. LOAD MARKETPLACE
let allProducts = [];

async function loadProducts() {
  const grid = el("productGrid");
  if (!grid) return;

  grid.textContent = "Chargement des annonces...";

  const { data, error } = await db
    .from("products")
    .select(
      "id,name,description,price,currency,location,image_urls"
    )
    .eq("status", "published")
    .order("created_at", { ascending: false });

  if (error) {
    grid.textContent = "Erreur : " + error.message;
    return;
  }

  allProducts = data || [];
  displayProducts(allProducts);
}

// 7. DISPLAY PRODUCTS
function displayProducts(products) {
  const grid = el("productGrid");
  if (!grid) return;

  grid.replaceChildren();

  if (!products.length) {
    grid.textContent = "Aucune annonce publiée pour le moment.";
    return;
  }

  products.forEach(product => {
    const card = document.createElement("article");
    card.className = "product-card";

    if (product.image_urls?.length) {
      const image = document.createElement("img");
      image.src = product.image_urls[0];
      image.alt = product.name;
      image.loading = "lazy";
      card.appendChild(image);
    }

    const title = document.createElement("h3");
    title.textContent = product.name;

    const description = document.createElement("p");
    description.textContent = product.description || "";

    const price = document.createElement("p");
    price.className = "price";
    price.textContent =
      `${product.price} ${product.currency || ""}`;

    const location = document.createElement("p");
    location.textContent = product.location || "";

    card.append(title, description, price, location);
    grid.appendChild(card);
  });
}

// 8. SEARCH PRODUCTS
el("productSearch")?.addEventListener("input", event => {
  const query = event.target.value.toLowerCase().trim();

  const filtered = allProducts.filter(product =>
    [
      product.name,
      product.description,
      product.location
    ].some(value =>
      (value || "").toLowerCase().includes(query)
    )
  );

  displayProducts(filtered);
});

// 9. PUBLISH PRODUCT
el("productForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  status("productStatusMessage", "Publication en cours...");

  const { data: auth, error: authError } =
    await db.auth.getUser();

  if (authError || !auth.user) {
    status(
      "productStatusMessage",
      "Connectez-vous avant de publier.",
      true
    );
    return;
  }

  const image = el("productImage").value.trim();

  const product = {
    seller_id: auth.user.id,
    name: el("productName").value.trim(),
    category: el("productCategory").value,
    price: Number(el("productPrice").value),
    currency: el("productCurrency").value,
    location: el("productLocation").value.trim(),
    contact_phone: el("productPhone").value.trim(),
    description: el("productDescription").value.trim(),
    image_urls: image ? [image] : [],
    status: "published"
  };

  const { error } = await db
    .from("products")
    .insert(product);

  if (error) {
    status("productStatusMessage", error.message, true);
    return;
  }

  status(
    "productStatusMessage",
    "Annonce publiée avec succès."
  );

  el("productForm").reset();
  await loadProducts();
});

// 10. PRIVATE CHAT
let activeConversation = null;

el("chatForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  status("chatStatus", "Envoi en cours...");

  const { data: auth, error: authError } =
    await db.auth.getUser();

  const user = auth?.user;

  if (authError || !user) {
    status(
      "chatStatus",
      "Connectez-vous pour envoyer un message.",
      true
    );
    return;
  }

  const recipient = el("chatRecipient").value.trim();
  const body = el("chatMessage").value.trim();

  if (!recipient || !body) {
    status(
      "chatStatus",
      "Entrez l'identifiant du destinataire et votre message.",
      true
    );
    return;
  }

  let conversationId = activeConversation;

  if (!conversationId) {
    const { data, error } = await db.rpc(
      "tiger_start_conversation",
      { p_other_user: recipient }
    );

    if (error) {
      status("chatStatus", error.message, true);
      return;
    }

    conversationId = data;
    activeConversation = data;
  }

  const { error } = await db
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: user.id,
      body: body
    });

  if (error) {
    status("chatStatus", error.message, true);
    return;
  }

  status("chatStatus", "Message envoyé.");

  el("chatMessage").value = "";

  await loadMessages();
});

// 11. LOAD PRIVATE MESSAGES
async function loadMessages() {
  if (!activeConversation) return;

  const list = el("messageList");
  if (!list) return;

  const { data, error } = await db
    .from("messages")
    .select("id,sender_id,body,created_at")
    .eq("conversation_id", activeConversation)
    .order("created_at", { ascending: true });

  list.replaceChildren();

  if (error) {
    list.textContent = error.message;
    return;
  }

  (data || []).forEach(message => {
    const item = document.createElement("p");
    item.className = "message";
    item.textContent = message.body;
    list.appendChild(item);
  });
}

// 12. INITIALIZE
db.auth.onAuthStateChange(() => {
  setTimeout(() => {
    updateAccount();
    loadProducts();
  }, 0);
});

loadProducts();
updateAccount();
