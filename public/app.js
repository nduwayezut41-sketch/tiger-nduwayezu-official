/* TIGER NDUWAYEZU OFFICIAL
   AUTHENTICATION + MARKETPLACE + PRIVATE CHAT
   PROFILE + OWNER + MODERATION + REPORTS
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

let allProducts = [];
let activeConversation = null;
let currentUserId = null;

/* 1. CREATE ACCOUNT */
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
      data: { full_name: fullName, phone }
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

/* 2. LOGIN */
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

/* 3. ACCOUNT DISPLAY */
async function updateAccount() {
  const { data, error } = await db.auth.getUser();

  if (error) {
    status("adminStatus", error.message, true);
    return;
  }

  const user = data.user;

  if (el("userPanel")) el("userPanel").hidden = !user;
  if (el("accountForms")) el("accountForms").hidden = !!user;

  if (user) {
    currentUserId = user.id;

    if (el("userEmail")) el("userEmail").textContent = user.email;

    status("adminStatus", "Compte connecté. Vérification des autorisations...");

    await loadProfile(user);
    await checkRole(user.id);
    await loadConversations();
    await prepareOwnerDashboard();
    await prepareModerationDashboard();
    await prepareReportsDashboard();
    prepareEmailChangeInterface();

  } else {
    currentUserId = null;
    activeConversation = null;

    if (el("messageList")) el("messageList").replaceChildren();
    if (el("tigerConversationList")) {
      el("tigerConversationList").replaceChildren();
    }

    status("adminStatus", "Connectez-vous pour accéder aux fonctions autorisées.");

    [
      "tigerOwnerDashboard",
      "tigerModerationDashboard",
      "tigerReportsPanel"
    ].forEach(id => {
      if (el(id)) el(id).hidden = true;
    });
  }
}

/* 4. LOAD PROFILE */
async function loadProfile(user) {
  const { data, error } = await db
    .from("profiles")
    .select("id,full_name,phone,avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    status("profileStatus", "Erreur profil : " + error.message, true);
    return;
  }

  if (!data) {
    status("profileStatus", "Profil introuvable. Contactez l'administrateur.", true);
    return;
  }

  const name = data.full_name || user.user_metadata?.full_name || "";
  const phone = data.phone || user.user_metadata?.phone || "";

  if (el("profileName")) el("profileName").value = name;
  if (el("profilePhone")) el("profilePhone").value = phone;
  if (el("profileDisplayName")) {
    el("profileDisplayName").textContent = name || "Utilisateur";
  }
  if (el("profileDisplayPhone")) {
    el("profileDisplayPhone").textContent = phone;
  }

  if (el("profileAvatar") && data.avatar_url) {
    const avatar = el("profileAvatar");
    if (avatar.tagName === "IMG") {
      avatar.src = data.avatar_url;
    } else {
      avatar.style.backgroundImage = `url("${data.avatar_url}")`;
      avatar.style.backgroundSize = "cover";
      avatar.style.backgroundPosition = "center";
    }
  }

  status("profileStatus", "Profil chargé.");
}

/* 5. UPDATE PROFILE AND PHOTO */
el("profileForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  status("profileStatus", "Enregistrement du profil...");

  const { data: auth, error: authError } = await db.auth.getUser();

  if (authError || !auth.user) {
    status("profileStatus", "Connectez-vous pour modifier votre profil.", true);
    return;
  }

  const user = auth.user;
  const fullName = el("profileName").value.trim();
  const phone = el("profilePhone").value.trim();

  if (!fullName) {
    status("profileStatus", "Veuillez saisir votre nom.", true);
    return;
  }

  const { data: oldProfile, error: profileReadError } = await db
    .from("profiles")
    .select("avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  if (profileReadError) {
    status("profileStatus", profileReadError.message, true);
    return;
  }

  let avatarUrl = oldProfile?.avatar_url || null;
  const file = el("profileImageFile")?.files?.[0];

  if (file) {
    if (!file.type.startsWith("image/")) {
      status("profileStatus", "Choisissez un fichier image.", true);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      status("profileStatus", "La photo ne doit pas dépasser 5 MB.", true);
      return;
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = `${user.id}/${Date.now()}-${safeName}`;

    status("profileStatus", "Téléchargement de la photo...");

    const { error: uploadError } = await db.storage
      .from("avatars")
      .upload(filePath, file, {
        upsert: true,
        contentType: file.type
      });

    if (uploadError) {
      status("profileStatus", "Erreur photo : " + uploadError.message, true);
      return;
    }

    const { data: publicData } = db.storage
      .from("avatars")
      .getPublicUrl(filePath);

    avatarUrl = publicData.publicUrl;
  }

  const { data: updatedProfile, error: updateError } = await db
    .from("profiles")
    .update({
      full_name: fullName,
      phone,
      avatar_url: avatarUrl
    })
    .eq("id", user.id)
    .select()
    .maybeSingle();

  if (updateError) {
    status("profileStatus", "Erreur : " + updateError.message, true);
    return;
  }

  if (!updatedProfile) {
    status("profileStatus", "Profil non mis à jour. Vérifiez votre profil.", true);
    return;
  }

  const { error: metadataError } = await db.auth.updateUser({
    data: { full_name: fullName, phone }
  });

  status(
    "profileStatus",
    metadataError
      ? "Profil enregistré, mais synchronisation du compte : " + metadataError.message
      : "Profil et photo enregistrés avec succès.",
    !!metadataError
  );

  if (el("profileDisplayName")) {
    el("profileDisplayName").textContent = fullName;
  }
  if (el("profileDisplayPhone")) {
    el("profileDisplayPhone").textContent = phone;
  }

  if (el("profileAvatar") && avatarUrl) {
    const avatar = el("profileAvatar");
    if (avatar.tagName === "IMG") {
      avatar.src = avatarUrl;
    } else {
      avatar.style.backgroundImage = `url("${avatarUrl}")`;
      avatar.style.backgroundSize = "cover";
      avatar.style.backgroundPosition = "center";
    }
  }

  if (el("profileImageFile")) el("profileImageFile").value = "";
});

/* 6. LOGOUT */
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

/* 7. CHECK USER ROLE */
async function checkRole(userId) {
  const { data, error } = await db
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    status("adminStatus", "Impossible de vérifier le rôle : " + error.message, true);
    return;
  }

  const role = data?.role || "user";

  status(
    "adminStatus",
    ["owner", "admin", "moderator"].includes(role)
      ? "Rôle actuel : " + role
      : "Votre compte est un compte utilisateur standard."
  );
}


/* 8. LOAD MARKETPLACE PRODUCTS */
async function loadProducts() {
  const grid = el("productGrid");
  if (!grid) return;

  grid.textContent = "Chargement des annonces...";

  let query = db
    .from("products")
    .select("id,name,description,price,currency,location,image_urls,seller_id,status,created_at");

  if (currentUserId) {
    query = query.or(
      `status.eq.published,seller_id.eq.${currentUserId}`
    );
  } else {
    query = query.eq("status", "published");
  }

  const { data, error } = await query.order(
    "created_at",
    { ascending: false }
  );

  if (error) {
    grid.textContent = "Erreur : " + error.message;
    return;
  }

  allProducts = data || [];
  displayProducts(allProducts);
}

/* 9. DISPLAY PRODUCTS + SELL + RELIST + REPORT */
function displayProducts(products) {
  const grid = el("productGrid");
  if (!grid) return;

  grid.replaceChildren();

  if (!products || products.length === 0) {
    grid.textContent = "Aucune annonce disponible.";
    return;
  }

  products.forEach(product => {
    const isOwner =
      currentUserId &&
      product.seller_id === currentUserId;

    const card = document.createElement("article");
    card.className = "product-card";

    if (product.image_urls?.length) {
      const image = document.createElement("img");
      image.src = product.image_urls[0];
      image.alt = product.name || "Produit";
      image.loading = "lazy";
      card.appendChild(image);
    }

    const title = document.createElement("h3");
    title.textContent = product.name || "Produit";

    const description = document.createElement("p");
    description.textContent = product.description || "";

    const price = document.createElement("p");
    price.className = "price";
    price.textContent =
      `${product.price} ${product.currency || ""}`;

    const location = document.createElement("p");
    location.textContent = product.location || "";

    card.append(title, description, price, location);

    /* SELLER STATUS */
    if (isOwner) {
      const productStatus = document.createElement("p");
      productStatus.style.fontWeight = "bold";

      const statusLabels = {
        published: "En ligne",
        pending: "En attente de validation",
        sold: "Vendu",
        rejected: "Refusé"
      };

      productStatus.textContent =
        "Statut : " +
        (statusLabels[product.status] || product.status);

      card.appendChild(productStatus);

      /* MARK AS SOLD */
      if (product.status === "published") {
        const soldButton = document.createElement("button");
        soldButton.type = "button";
        soldButton.textContent = "Marquer comme vendu";

        soldButton.addEventListener("click", async () => {
          if (!confirm("Confirmez-vous que ce produit a été vendu ?")) {
            return;
          }

          soldButton.disabled = true;
          soldButton.textContent = "Enregistrement...";

          const { error } = await db.rpc(
            "tiger_mark_product_sold",
            { p_product_id: product.id }
          );

          if (error) {
            alert("Erreur : " + error.message);
            soldButton.disabled = false;
            soldButton.textContent = "Marquer comme vendu";
            return;
          }

          alert("Produit marqué comme vendu.");
          await loadProducts();
        });

        card.appendChild(soldButton);
      }

      /* RELIST SOLD PRODUCT */
      if (product.status === "sold") {
        const relistButton = document.createElement("button");
        relistButton.type = "button";
        relistButton.textContent = "Remettre en vente";

        relistButton.addEventListener("click", async () => {
          if (!confirm(
            "Voulez-vous soumettre à nouveau cette annonce pour validation ?"
          )) {
            return;
          }

          relistButton.disabled = true;
          relistButton.textContent = "Soumission en cours...";

          const { error } = await db.rpc(
            "tiger_relist_sold_product",
            { p_product_id: product.id }
          );

          if (error) {
            alert("Erreur : " + error.message);
            relistButton.disabled = false;
            relistButton.textContent = "Remettre en vente";
            return;
          }

          alert(
            "Annonce soumise. Elle sera vérifiée par notre équipe avant sa remise en ligne."
          );

          await loadProducts();
        });

        card.appendChild(relistButton);
      }
    }

    /* REPORT OTHER SELLERS' PUBLISHED PRODUCTS */
    if (!isOwner && product.status === "published" && currentUserId) {
      const reportButton = document.createElement("button");
      reportButton.type = "button";
      reportButton.textContent = "Signaler cette annonce";

      reportButton.addEventListener("click", async () => {
        const { data: auth, error: authError } =
          await db.auth.getUser();

        if (authError || !auth?.user) {
          alert("Connectez-vous pour signaler cette annonce.");
          return;
        }

        const choice = prompt(
          "Choisissez le motif :\n" +
          "1 - Arnaque / fraude\n" +
          "2 - Contrefaçon\n" +
          "3 - Produit interdit\n" +
          "4 - Annonce trompeuse\n" +
          "5 - Autre"
        );

        if (!choice) return;

        const reasons = {
          "1": "scam",
          "2": "counterfeit",
          "3": "prohibited",
          "4": "misleading",
          "5": "other"
        };

        const reason = reasons[choice.trim()];

        if (!reason) {
          alert("Choix invalide.");
          return;
        }

        const details = prompt(
          "Précisez votre signalement (facultatif, 1000 caractères maximum) :"
        );

        if (details && details.length > 1000) {
          alert("Votre description dépasse 1000 caractères.");
          return;
        }

        reportButton.disabled = true;

        const { error } = await db.rpc(
          "tiger_submit_product_report",
          {
            p_product_id: product.id,
            p_reason: reason,
            p_details: details || null
          }
        );

        reportButton.disabled = false;

        if (error) {
          alert("Erreur : " + error.message);
          return;
        }

        alert("Votre signalement a été envoyé avec succès.");
      });

      card.appendChild(reportButton);
    }

    grid.appendChild(card);
  });
}


/* 10. PRODUCT SEARCH */
el("productSearch")?.addEventListener("input", event => {
  const query = event.target.value.toLowerCase().trim();

  displayProducts(
    allProducts.filter(product =>
      [
        product.name,
        product.description,
        product.location
      ].some(value =>
        (value || "").toLowerCase().includes(query)
      )
    )
  );
});

/* 11. PUBLISH PRODUCT */
el("productForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  status("productStatusMessage", "Publication en cours...");

  const { data: auth, error: authError } = await db.auth.getUser();

  if (authError || !auth.user) {
    status("productStatusMessage", "Connectez-vous avant de publier.", true);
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
    status: "pending"
  };

  const { error } = await db.from("products").insert(product);

  if (error) {
    status("productStatusMessage", error.message, true);
    return;
  }

  status("productStatusMessage", "Annonce publiée avec succès.");
  el("productForm").reset();
  await loadProducts();
});

/* 12. PREPARE PRIVATE CHAT */
function prepareChatInterface() {
  const chatForm = el("chatForm");
  if (!chatForm || el("tigerConversationList")) return;

  const heading = document.createElement("h3");
  heading.textContent = "Mes conversations";

  const list = document.createElement("div");
  list.id = "tigerConversationList";
  list.style.marginBottom = "15px";

  chatForm.parentNode.insertBefore(heading, chatForm);
  chatForm.parentNode.insertBefore(list, chatForm);
}

/* 13. LOAD USER CONVERSATIONS */
async function loadConversations() {
  prepareChatInterface();

  const list = el("tigerConversationList");
  if (!list) return;

  const { data: auth, error: authError } = await db.auth.getUser();

  if (authError || !auth.user) return;

  currentUserId = auth.user.id;
  list.textContent = "Chargement des conversations...";

  const { data, error } = await db.rpc(
    "tiger_list_my_conversations"
  );

  if (error) {
    list.textContent = "Erreur : " + error.message;
    return;
  }

  list.replaceChildren();

  if (!data || data.length === 0) {
    list.textContent = "Aucune conversation pour le moment.";
    return;
  }

  data.forEach(conversation => {
    const card = document.createElement("div");
    card.style.padding = "12px";
    card.style.marginBottom = "10px";
    card.style.border = "1px solid #d6ad45";
    card.style.borderRadius = "8px";
    card.style.background = "#171717";

    const name = document.createElement("strong");
    name.textContent = conversation.other_user_name || "Membre";

    const preview = document.createElement("p");
    preview.textContent =
      conversation.last_message || "Aucun message pour le moment.";

    const date = document.createElement("small");
    date.textContent = conversation.last_message_at
      ? new Date(conversation.last_message_at).toLocaleString()
      : "";

    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Ouvrir la conversation";

    button.addEventListener("click", async () => {
      await selectConversation(conversation.conversation_id);
    });

    card.append(name, preview, date, button);
    list.appendChild(card);
  });

  if (
    activeConversation &&
    data.some(item =>
      item.conversation_id === activeConversation
    )
  ) {
    await loadMessages();
  } else if (!activeConversation && data.length === 1) {
    await selectConversation(data[0].conversation_id);
  }
}

/* 14. SELECT A CONVERSATION */
async function selectConversation(conversationId) {
  activeConversation = conversationId;

  const { data: members, error } = await db
    .from("conversation_members")
    .select("user_id")
    .eq("conversation_id", conversationId);

  if (error) {
    status("chatStatus", error.message, true);
    return;
  }

  const otherMember = (members || []).find(
    member => member.user_id !== currentUserId
  );

  if (otherMember && el("chatRecipient")) {
    el("chatRecipient").value = otherMember.user_id;
  }

  status("chatStatus", "Conversation ouverte.");
  await loadMessages();
}

/* 15. SEND PRIVATE MESSAGE */
el("chatForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  status("chatStatus", "Envoi en cours...");

  const { data: auth, error: authError } = await db.auth.getUser();

  if (authError || !auth.user) {
    status("chatStatus", "Connectez-vous pour envoyer un message.", true);
    return;
  }

  const recipient = el("chatRecipient").value.trim();
  const body = el("chatMessage").value.trim();

  if (!body) {
    status("chatStatus", "Écrivez votre message.", true);
    return;
  }

  let conversationId = activeConversation;

  if (!conversationId) {
    if (!recipient) {
      status("chatStatus", "Entrez l'ID du destinataire.", true);
      return;
    }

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

  const { error } = await db.from("messages").insert({
    conversation_id: conversationId,
    sender_id: auth.user.id,
    body
  });

  if (error) {
    status("chatStatus", error.message, true);
    return;
  }

  status("chatStatus", "Message envoyé.");
  el("chatMessage").value = "";

  await loadConversations();
  await loadMessages();
});

/* 16. LOAD MESSAGES */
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
    list.textContent = "Erreur : " + error.message;
    return;
  }

  if (!data || data.length === 0) {
    list.textContent = "Aucun message dans cette conversation.";
    return;
  }

  data.forEach(message => {
    const item = document.createElement("p");
    item.className = "message";

    const sender = document.createElement("strong");
    sender.textContent =
      message.sender_id === currentUserId ? "Moi : " : "Autre membre : ";

    const content = document.createElement("span");
    content.textContent = message.body;

    item.append(sender, content);
    list.appendChild(item);
  });
}

/* 17. REFRESH CHAT */
async function refreshChat() {
  if (!currentUserId) return;
  await loadConversations();
}

/* 18. INITIALIZE WEBSITE */
prepareChatInterface();

db.auth.onAuthStateChange(() => {
  setTimeout(async () => {
    await updateAccount();
    await loadProducts();
  }, 0);
});

loadProducts();
updateAccount();
setInterval(refreshChat, 10000);

/* 19. EMAIL CHANGE INTERFACE */
function prepareEmailChangeInterface() {
  const panel = el("userPanel");
  if (!panel || el("tigerEmailChange")) return;

  const section = document.createElement("section");
  section.id = "tigerEmailChange";
  section.style.marginTop = "25px";
  section.style.padding = "18px";
  section.style.border = "1px solid #d6ad45";
  section.style.borderRadius = "10px";

  const heading = document.createElement("h3");
  heading.textContent = "Changer mon adresse e-mail";

  const description = document.createElement("p");
  description.textContent =
    "Entrez votre nouvelle adresse e-mail. Un message de confirmation vous sera envoyé.";

  const form = document.createElement("form");
  form.id = "tigerEmailChangeForm";

  const input = document.createElement("input");
  input.id = "tigerNewEmail";
  input.type = "email";
  input.placeholder = "Nouvelle adresse e-mail";
  input.required = true;
  input.autocomplete = "email";
  input.style.display = "block";
  input.style.width = "100%";
  input.style.padding = "12px";
  input.style.marginBottom = "12px";
  input.style.boxSizing = "border-box";

  const button = document.createElement("button");
  button.type = "submit";
  button.textContent = "Envoyer la demande de changement";
  button.style.padding = "12px";
  button.style.background = "#d6ad45";
  button.style.color = "#080808";
  button.style.border = "0";
  button.style.borderRadius = "7px";

  const message = document.createElement("p");
  message.id = "tigerEmailStatus";

  form.append(input, button, message);
  section.append(heading, description, form);
  panel.appendChild(section);

  form.addEventListener("submit", async event => {
    event.preventDefault();

    const newEmail = input.value.trim().toLowerCase();

    if (!newEmail) {
      status("tigerEmailStatus", "Entrez une adresse e-mail valide.", true);
      return;
    }

    const { data: auth, error: authError } = await db.auth.getUser();

    if (authError || !auth.user) {
      status("tigerEmailStatus", "Connectez-vous pour changer votre adresse e-mail.", true);
      return;
    }

    if (newEmail === (auth.user.email || "").toLowerCase()) {
      status("tigerEmailStatus", "Cette adresse e-mail est déjà utilisée.", true);
      return;
    }

    button.disabled = true;
    button.textContent = "Envoi en cours...";

    const { error } = await db.auth.updateUser({ email: newEmail });

    button.disabled = false;
    button.textContent = "Envoyer la demande de changement";

    if (error) {
      status("tigerEmailStatus", error.message, true);
      return;
    }

    input.value = "";
    status(
      "tigerEmailStatus",
      "Demande envoyée. Vérifiez votre ancienne et votre nouvelle boîte e-mail."
    );
  });
}

/* 20. OWNER DASHBOARD */
async function prepareOwnerDashboard() {
  const adminSection = el("administration");
  if (!adminSection) return;

  let dashboard = el("tigerOwnerDashboard");

  if (!dashboard) {
    dashboard = document.createElement("div");
    dashboard.id = "tigerOwnerDashboard";
    dashboard.style.marginTop = "25px";
    dashboard.style.padding = "18px";
    dashboard.style.background = "#151515";
    dashboard.style.border = "1px solid #d6ad45";
    dashboard.style.borderRadius = "12px";
    adminSection.appendChild(dashboard);
  }

  const { data: auth } = await db.auth.getUser();

  if (!auth?.user) {
    dashboard.hidden = true;
    return;
  }

  const { data: profile, error: profileError } = await db
    .from("profiles")
    .select("role")
    .eq("id", auth.user.id)
    .maybeSingle();

  if (profileError || profile?.role !== "owner") {
    dashboard.hidden = true;
    return;
  }

  dashboard.hidden = false;
  dashboard.replaceChildren();

  const heading = document.createElement("h3");
  heading.textContent = "Tableau de bord du Owner";

  const description = document.createElement("p");
  description.textContent =
    "Gestion sécurisée des utilisateurs et des autorisations.";

  const refreshButton = document.createElement("button");
  refreshButton.type = "button";
  refreshButton.textContent = "Actualiser la liste";

  const message = document.createElement("p");
  message.id = "tigerOwnerMessage";

  const userList = document.createElement("div");
  userList.id = "tigerOwnerUserList";

  dashboard.append(heading, description, refreshButton, message, userList);

  async function loadOwnerUsers() {
    userList.textContent = "Chargement des utilisateurs...";
    message.textContent = "";

    const { data, error } = await db.rpc("tiger_owner_list_users");

    if (error) {
      userList.textContent = "Erreur : " + error.message;
      return;
    }

    userList.replaceChildren();

    if (!data || data.length === 0) {
      userList.textContent = "Aucun utilisateur trouvé.";
      return;
    }

    data.forEach(user => {
      const card = document.createElement("article");
      card.style.padding = "14px";
      card.style.marginTop = "12px";
      card.style.border = "1px solid #555";
      card.style.borderRadius = "8px";

      const name = document.createElement("h4");
      name.textContent = user.full_name || "Sans nom";

      const email = document.createElement("p");
      email.textContent = "Email : " + (user.email || "");

      const phone = document.createElement("p");
      phone.textContent = "Téléphone : " + (user.phone || "");

      const role = document.createElement("p");
      role.textContent = "Rôle actuel : " + user.role;

      const select = document.createElement("select");

      [
        ["user", "User"],
        ["moderator", "Moderator"],
        ["admin", "Admin"]
      ].forEach(([value, label]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        select.appendChild(option);
      });

      select.value = user.role;

      const saveButton = document.createElement("button");
      saveButton.type = "button";
      saveButton.textContent = "Enregistrer le rôle";

      saveButton.addEventListener("click", async () => {
        saveButton.disabled = true;
        message.textContent = "Modification en cours...";

        const { error: updateError } = await db.rpc(
          "tiger_set_user_role",
          {
            p_user_id: user.user_id,
            p_role: select.value
          }
        );

        saveButton.disabled = false;

        if (updateError) {
          message.textContent = "Erreur : " + updateError.message;
          return;
        }

        message.textContent = "Rôle modifié avec succès.";
        await loadOwnerUsers();
      });

      card.append(name, email, phone, role, select, saveButton);
      userList.appendChild(card);
    });
  }

  refreshButton.addEventListener("click", loadOwnerUsers);
  await loadOwnerUsers();
}

/* 21. MARKETPLACE MODERATION DASHBOARD */
async function prepareModerationDashboard() {
  const section = el("administration");
  if (!section) return;

  let panel = el("tigerModerationDashboard");

  if (!panel) {
    panel = document.createElement("div");
    panel.id = "tigerModerationDashboard";
    panel.style.marginTop = "25px";
    panel.style.padding = "18px";
    panel.style.border = "1px solid #d6ad45";
    panel.style.borderRadius = "12px";
    panel.style.background = "#151515";
    section.appendChild(panel);
  }

  const { data: auth } = await db.auth.getUser();

  if (!auth?.user) {
    panel.hidden = true;
    return;
  }

  const { data: profile } = await db
    .from("profiles")
    .select("role")
    .eq("id", auth.user.id)
    .maybeSingle();

  if (!profile || !["owner", "admin", "moderator"].includes(profile.role)) {
    panel.hidden = true;
    return;
  }

  panel.hidden = false;
  panel.replaceChildren();

  const heading = document.createElement("h3");
  heading.textContent = "Modération du Marketplace";

  const info = document.createElement("p");
  info.textContent = "Contrôle des annonces et produits.";

  const list = document.createElement("div");
  const message = document.createElement("p");

  const refresh = document.createElement("button");
  refresh.textContent = "Actualiser les produits";

  panel.append(heading, info, refresh, message, list);

  async function loadModerationProducts() {
    list.textContent = "Chargement...";

    const { data, error } = await db.rpc("tiger_moderation_list_products");

    if (error) {
      list.textContent = "Erreur : " + error.message;
      return;
    }

    list.replaceChildren();

    if (!data || data.length === 0) {
      list.textContent = "Aucun produit trouvé.";
      return;
    }

    data.forEach(product => {
      const card = document.createElement("article");
      card.style.padding = "14px";
      card.style.marginTop = "12px";
      card.style.border = "1px solid #555";
      card.style.borderRadius = "8px";

      const title = document.createElement("h4");
      title.textContent = product.product_name || "Sans nom";

      const seller = document.createElement("p");
      seller.textContent = "Vendeur : " + product.seller_name;

      const price = document.createElement("p");
      price.textContent =
        "Prix : " + product.price + " " + (product.currency || "");

      const productStatus = document.createElement("p");
      productStatus.textContent = "Statut : " + product.product_status;

      const approve = document.createElement("button");
      approve.textContent = "Publier";

      const reject = document.createElement("button");
      reject.textContent = "Rejeter";

      async function updateProductStatus(newStatus) {
        approve.disabled = true;
        reject.disabled = true;
        message.textContent = "Mise à jour...";

        const { error } = await db.rpc(
          "tiger_moderation_update_product",
          {
            p_product_id: product.product_id,
            p_new_status: newStatus
          }
        );

        approve.disabled = false;
        reject.disabled = false;

        if (error) {
          message.textContent = "Erreur : " + error.message;
          return;
        }

        message.textContent = "Statut mis à jour.";
        await loadModerationProducts();
        await loadProducts();
      }

      approve.addEventListener("click", () => updateProductStatus("published"));
      reject.addEventListener("click", () => updateProductStatus("rejected"));

      card.append(title, seller, price, productStatus, approve, reject);
      list.appendChild(card);
    });
  }

  refresh.addEventListener("click", loadModerationProducts);
  await loadModerationProducts();
}

/* 22. PRODUCT REPORTS DASHBOARD */
async function prepareReportsDashboard() {
  const section = el("administration");
  if (!section) return;

  const { data: auth } = await db.auth.getUser();

  if (!auth?.user) return;

  const { data: profile } = await db
    .from("profiles")
    .select("role")
    .eq("id", auth.user.id)
    .maybeSingle();

  if (!profile || !["owner", "admin", "moderator"].includes(profile.role)) {
    return;
  }

  let panel = el("tigerReportsPanel");

  if (!panel) {
    panel = document.createElement("section");
    panel.id = "tigerReportsPanel";
    panel.style.marginTop = "25px";
    panel.style.padding = "18px";
    panel.style.border = "1px solid #d6ad45";
    panel.style.borderRadius = "12px";
    panel.style.background = "#151515";
    section.appendChild(panel);
  }

  panel.hidden = false;
  panel.replaceChildren();

  const heading = document.createElement("h3");
  heading.textContent = "Signalements des annonces";

  const refresh = document.createElement("button");
  refresh.type = "button";
  refresh.textContent = "Actualiser les signalements";

  const message = document.createElement("p");
  const list = document.createElement("div");

  panel.append(heading, refresh, message, list);

  async function loadTigerReports() {
    list.textContent = "Chargement des signalements...";
    message.textContent = "";

    const { data, error } = await db.rpc("tiger_moderation_list_reports");

    if (error) {
      list.textContent = "Erreur : " + error.message;
      return;
    }

    list.replaceChildren();

    if (!data || data.length === 0) {
      list.textContent = "Aucun signalement pour le moment.";
      return;
    }

    const reasons = {
      scam: "Arnaque / fraude",
      counterfeit: "Contrefaçon",
      prohibited: "Produit interdit",
      misleading: "Annonce trompeuse",
      other: "Autre"
    };

    const statuses = {
      pending: "En attente",
      reviewed: "Examiné",
      dismissed: "Classé sans suite",
      actioned: "Action prise"
    };

    data.forEach(report => {
      const card = document.createElement("article");
      card.style.padding = "14px";
      card.style.marginTop = "12px";
      card.style.border = "1px solid #555";
      card.style.borderRadius = "8px";

      const title = document.createElement("h4");
      title.textContent = report.product_name || "Annonce";

      const reporter = document.createElement("p");
      reporter.textContent = "Signalé par : " + report.reporter_name;

      const reason = document.createElement("p");
      reason.textContent = "Motif : " + (reasons[report.reason] || report.reason);

      const details = document.createElement("p");
      details.textContent = "Détails : " + (report.details || "Aucun détail");

      const reportStatus = document.createElement("p");
      reportStatus.textContent =
        "Statut : " + (statuses[report.report_status] || report.report_status);

      card.append(title, reporter, reason, details, reportStatus);

      const actions = [
        ["Examiné", "reviewed"],
        ["Classer sans suite", "dismissed"],
        ["Action prise", "actioned"]
      ];

      actions.forEach(([label, newStatus]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.style.margin = "5px";

        button.addEventListener("click", async () => {
          button.disabled = true;
          message.textContent = "Mise à jour du signalement...";

          const { error } = await db.rpc(
            "tiger_moderation_update_report",
            {
              p_report_id: report.report_id,
              p_new_status: newStatus
            }
          );

          if (error) {
            message.textContent = "Erreur : " + error.message;
            button.disabled = false;
            return;
          }

          message.textContent = "Statut du signalement mis à jour.";
          await loadTigerReports();
        });

        card.appendChild(button);
      });

      list.appendChild(card);
    });
  }

  refresh.addEventListener("click", loadTigerReports);
  await loadTigerReports();
}

/* 23. INITIALIZE DASHBOARDS AFTER LOGIN */
db.auth.onAuthStateChange(() => {
  setTimeout(async () => {
    await prepareOwnerDashboard();
    await prepareModerationDashboard();
    await prepareReportsDashboard();
    prepareEmailChangeInterface();
  }, 300);
});

prepareOwnerDashboard();
prepareModerationDashboard();
prepareReportsDashboard();
prepareEmailChangeInterface();

/* 24. TIGER SELLER DASHBOARD */
async function prepareSellerDashboard() {
  const panelParent = el("userPanel");
  if (!panelParent) return;

  let panel = el("tigerSellerDashboard");

  if (!panel) {
    panel = document.createElement("section");
    panel.id = "tigerSellerDashboard";
    panel.style.marginTop = "25px";
    panel.style.padding = "18px";
    panel.style.background = "#151515";
    panel.style.border = "1px solid #d6ad45";
    panel.style.borderRadius = "12px";
    panelParent.appendChild(panel);
  }

  const { data: auth, error: authError } = await db.auth.getUser();

  if (authError || !auth?.user) {
    panel.hidden = true;
    return;
  }

  panel.hidden = false;
  panel.replaceChildren();

  const heading = document.createElement("h3");
  heading.textContent = "Mon espace vendeur";

  const description = document.createElement("p");
  description.textContent =
    "Suivez vos annonces et vos ventes depuis un seul espace.";

  const message = document.createElement("p");

  const refreshButton = document.createElement("button");
  refreshButton.type = "button";
  refreshButton.textContent = "Actualiser mon espace";

  const metrics = document.createElement("div");
  metrics.style.display = "grid";
  metrics.style.gridTemplateColumns =
    "repeat(auto-fit, minmax(130px, 1fr))";
  metrics.style.gap = "10px";
  metrics.style.marginTop = "15px";

  const productsHeading = document.createElement("h4");
  productsHeading.textContent = "Mes annonces";

  const productList = document.createElement("div");

  panel.append(
    heading,
    description,
    refreshButton,
    message,
    metrics,
    productsHeading,
    productList
  );

  function createMetric(label, value) {
    const card = document.createElement("div");
    card.style.padding = "14px";
    card.style.background = "#222";
    card.style.border = "1px solid #555";
    card.style.borderRadius = "8px";

    const number = document.createElement("h3");
    number.textContent = String(value);
    number.style.color = "#d6ad45";

    const text = document.createElement("p");
    text.textContent = label;

    card.append(number, text);
    return card;
  }

  async function loadSellerData() {
    message.textContent = "Chargement de vos annonces...";
    productList.replaceChildren();
    metrics.replaceChildren();

    const { data, error } = await db
      .from("products")
      .select(
        "id,name,price,currency,status,location,created_at"
      )
      .eq("seller_id", auth.user.id)
      .order("created_at", { ascending: false });

    if (error) {
      message.textContent = "Erreur : " + error.message;
      return;
    }

    const products = data || [];

    const total = products.length;
    const published = products.filter(
      p => p.status === "published"
    ).length;
    const pending = products.filter(
      p => p.status === "pending"
    ).length;
    const sold = products.filter(
      p => p.status === "sold"
    ).length;
    const rejected = products.filter(
      p => p.status === "rejected"
    ).length;

    metrics.append(
      createMetric("Total annonces", total),
      createMetric("En ligne", published),
      createMetric("En attente", pending),
      createMetric("Vendus", sold),
      createMetric("Refusés", rejected)
    );

    message.textContent =
      "Vos statistiques ont été actualisées.";

    if (products.length === 0) {
      productList.textContent =
        "Vous n'avez pas encore publié d'annonce.";
      return;
    }

    const statusLabels = {
      published: "En ligne",
      pending: "En attente de validation",
      sold: "Vendu",
      rejected: "Refusé"
    };

    products.forEach(product => {
      const card = document.createElement("article");
      card.style.padding = "14px";
      card.style.marginTop = "12px";
      card.style.border = "1px solid #555";
      card.style.borderRadius = "8px";

      const name = document.createElement("h4");
      name.textContent = product.name || "Produit";

      const price = document.createElement("p");
      price.textContent =
        "Prix : " + product.price + " " +
        (product.currency || "");

      const location = document.createElement("p");
      location.textContent =
        "Localisation : " + (product.location || "Non précisée");

      const statusText = document.createElement("p");
      statusText.style.fontWeight = "bold";
      statusText.style.color = "#d6ad45";
      statusText.textContent =
        "Statut : " +
        (statusLabels[product.status] || product.status);

      card.append(name, price, location, statusText);
      productList.appendChild(card);
    });

    /* SALES VALUE SUMMARY */
    const soldProducts = products.filter(
      p => p.status === "sold"
    );

    const currencyTotals = {};

    soldProducts.forEach(product => {
      const currency = product.currency || "Devise inconnue";
      currencyTotals[currency] =
        (currencyTotals[currency] || 0) +
        Number(product.price || 0);
    });

    const salesHeading = document.createElement("h4");
    salesHeading.textContent =
      "Valeur des annonces vendues (selon les prix affichés)";
    productList.appendChild(salesHeading);

    if (Object.keys(currencyTotals).length === 0) {
      const noSales = document.createElement("p");
      noSales.textContent = "Aucun produit vendu pour le moment.";
      productList.appendChild(noSales);
    } else {
      Object.entries(currencyTotals).forEach(
        ([currency, amount]) => {
          const line = document.createElement("p");
          line.textContent =
            amount.toLocaleString() + " " + currency;
          productList.appendChild(line);
        }
      );
    }

    const note = document.createElement("p");
    note.style.fontSize = "13px";
    note.textContent =
      "Ces montants représentent la valeur des annonces marquées comme vendues, et non des paiements confirmés.";
    productList.appendChild(note);
  }

  refreshButton.addEventListener("click", loadSellerData);

  await loadSellerData();
}

/* INITIALIZE SELLER DASHBOARD */
db.auth.onAuthStateChange(() => {
  setTimeout(() => {
    prepareSellerDashboard();
  }, 500);
});

prepareSellerDashboard();

/* 25. TIGER CUSTOMER SUPPORT CENTER */

async function prepareTigerSupportCenter() {
  const parent = el("userPanel");
  if (!parent) return;

  const { data: auth } = await db.auth.getUser();
  if (!auth?.user) return;

  let panel = el("tigerSupportCenter");

  if (!panel) {
    panel = document.createElement("section");
    panel.id = "tigerSupportCenter";
    panel.style.cssText =
      "margin-top:25px;padding:18px;background:#151515;border:1px solid #d6ad45;border-radius:12px;";
    parent.appendChild(panel);
  }

  panel.replaceChildren();

  const heading = document.createElement("h3");
  heading.textContent = "Centre d'assistance";

  const description = document.createElement("p");
  description.textContent =
    "Besoin d'aide ? Envoyez-nous votre demande.";

  const subject = document.createElement("input");
  subject.placeholder = "Sujet de votre demande";
  subject.style.cssText = "display:block;width:100%;margin:10px 0;padding:10px;";

  const category = document.createElement("select");
  category.style.cssText = "display:block;width:100%;margin:10px 0;padding:10px;";

  [
    ["general", "Question générale"],
    ["account", "Mon compte"],
    ["payment", "Paiement"],
    ["product", "Produit ou annonce"],
    ["security", "Sécurité"],
    ["other", "Autre"]
  ].forEach(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    category.appendChild(option);
  });

  const message = document.createElement("textarea");
  message.placeholder = "Décrivez votre problème...";
  message.rows = 4;
  message.style.cssText = "display:block;width:100%;margin:10px 0;padding:10px;";

  const send = document.createElement("button");
  send.type = "button";
  send.textContent = "Envoyer ma demande";

  const notice = document.createElement("p");

  const ticketsHeading = document.createElement("h4");
  ticketsHeading.textContent = "Mes demandes d'assistance";

  const ticketList = document.createElement("div");

  panel.append(
    heading,
    description,
    subject,
    category,
    message,
    send,
    notice,
    ticketsHeading,
    ticketList
  );

  async function loadMyTickets() {
    ticketList.textContent = "Chargement...";

    const { data, error } = await db.rpc(
      "tiger_list_my_support_tickets"
    );

    if (error) {
      ticketList.textContent = "Erreur : " + error.message;
      return;
    }

    ticketList.replaceChildren();

    if (!data || data.length === 0) {
      ticketList.textContent = "Aucune demande pour le moment.";
      return;
    }

    data.forEach(ticket => {
      const card = document.createElement("article");
      card.style.cssText =
        "padding:12px;margin-top:12px;border:1px solid #555;border-radius:8px;";

      const title = document.createElement("h4");
      title.textContent = ticket.subject;

      const status = document.createElement("p");
      status.textContent =
        "Statut : " + ticket.status;

      const lastMessage = document.createElement("p");
      lastMessage.textContent =
        "Dernier message : " + (ticket.last_message || "");

      const reply = document.createElement("button");
      reply.type = "button";
      reply.textContent = "Répondre";

      reply.addEventListener("click", async () => {
        const answer = prompt("Votre réponse :");
        if (!answer || !answer.trim()) return;

        const { error } = await db.rpc(
          "tiger_support_reply",
          {
            p_ticket_id: ticket.ticket_id,
            p_message: answer.trim()
          }
        );

        if (error) {
          alert("Erreur : " + error.message);
        } else {
          alert("Réponse envoyée.");
          await loadMyTickets();
        }
      });

      card.append(title, status, lastMessage, reply);
      ticketList.appendChild(card);
    });
  }

  send.addEventListener("click", async () => {
    if (subject.value.trim().length < 3) {
      notice.textContent = "Veuillez saisir un sujet valide.";
      return;
    }

    if (message.value.trim().length < 5) {
      notice.textContent = "Veuillez décrire votre demande.";
      return;
    }

    send.disabled = true;
    notice.textContent = "Envoi en cours...";

    const { error } = await db.rpc(
      "tiger_create_support_ticket",
      {
        p_subject: subject.value.trim(),
        p_message: message.value.trim(),
        p_category: category.value
      }
    );

    send.disabled = false;

    if (error) {
      notice.textContent = "Erreur : " + error.message;
      return;
    }

    notice.textContent = "Votre demande a été envoyée.";
    subject.value = "";
    message.value = "";

    await loadMyTickets();
  });

  await loadMyTickets();
}

/* 26. TIGER ADMIN SUPPORT DASHBOARD */

async function prepareTigerAdminSupport() {
  const parent = el("administration");
  if (!parent) return;

  const { data: auth } = await db.auth.getUser();
  if (!auth?.user) return;

  const { data: profile } = await db
    .from("profiles")
    .select("role")
    .eq("id", auth.user.id)
    .maybeSingle();

  if (
    !profile ||
    !["owner", "admin", "moderator"].includes(profile.role)
  ) return;

  let panel = el("tigerAdminSupport");

  if (!panel) {
    panel = document.createElement("section");
    panel.id = "tigerAdminSupport";
    panel.style.cssText =
      "margin-top:25px;padding:18px;background:#151515;border:1px solid #d6ad45;border-radius:12px;";
    parent.appendChild(panel);
  }

  panel.replaceChildren();

  const heading = document.createElement("h3");
  heading.textContent = "Gestion du service client";

  const refresh = document.createElement("button");
  refresh.type = "button";
  refresh.textContent = "Actualiser les demandes";

  const notice = document.createElement("p");
  const list = document.createElement("div");

  panel.append(heading, refresh, notice, list);

  async function loadTickets() {
    list.textContent = "Chargement des demandes...";

    const { data, error } = await db.rpc(
      "tiger_admin_list_support_tickets"
    );

    if (error) {
      list.textContent = "Erreur : " + error.message;
      return;
    }

    list.replaceChildren();

    if (!data || data.length === 0) {
      list.textContent = "Aucune demande reçue.";
      return;
    }

    data.forEach(ticket => {
      const card = document.createElement("article");
      card.style.cssText =
        "padding:12px;margin-top:12px;border:1px solid #555;border-radius:8px;";

      const title = document.createElement("h4");
      title.textContent = ticket.subject;

      const customer = document.createElement("p");
      customer.textContent =
        "Client : " + ticket.customer_name;

      const category = document.createElement("p");
      category.textContent =
        "Catégorie : " + ticket.category;

      const status = document.createElement("p");
      status.textContent =
        "Statut : " + ticket.status;

      const lastMessage = document.createElement("p");
      lastMessage.textContent =
        "Dernier message : " + (ticket.last_message || "");

      const reply = document.createElement("button");
      reply.type = "button";
      reply.textContent = "Répondre au client";

      reply.addEventListener("click", async () => {
        const answer = prompt("Votre réponse au client :");
        if (!answer || !answer.trim()) return;

        const { error } = await db.rpc(
          "tiger_support_reply",
          {
            p_ticket_id: ticket.ticket_id,
            p_message: answer.trim()
          }
        );

        if (error) {
          alert("Erreur : " + error.message);
        } else {
          alert("Réponse envoyée au client.");
          await loadTickets();
        }
      });

      const statusButtons = [
        ["En attente", "pending"],
        ["En cours", "in_progress"],
        ["Résolu", "resolved"]
      ];

      const actions = document.createElement("div");
      actions.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;";

      statusButtons.forEach(([label, value]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;

        button.addEventListener("click", async () => {
          const { error } = await db.rpc(
            "tiger_update_support_status",
            {
              p_ticket_id: ticket.ticket_id,
              p_new_status: value
            }
          );

          if (error) {
            alert("Erreur : " + error.message);
          } else {
            await loadTickets();
          }
        });

        actions.appendChild(button);
      });

      card.append(
        title,
        customer,
        category,
        status,
        lastMessage,
        reply,
        actions
      );

      list.appendChild(card);
    });
  }

  refresh.addEventListener("click", loadTickets);
  await loadTickets();
}

/* 27. INITIALIZE TIGER SUPPORT */

db.auth.onAuthStateChange(() => {
  setTimeout(() => {
    prepareTigerSupportCenter();
    prepareTigerAdminSupport();
  }, 800);
});

prepareTigerSupportCenter();
/* 28. TIGER MARKETPLACE ORDERS */

async function prepareTigerOrders() {
  const parent = el("userPanel");
  if (!parent) return;

  const { data: auth } = await db.auth.getUser();
  if (!auth?.user) return;

  let panel = el("tigerOrdersPanel");

  if (!panel) {
    panel = document.createElement("section");
    panel.id = "tigerOrdersPanel";
    panel.style.cssText =
      "margin-top:25px;padding:18px;background:#151515;border:1px solid #d6ad45;border-radius:12px;";
    parent.appendChild(panel);
  }

  panel.replaceChildren();

  const heading = document.createElement("h3");
  heading.textContent = "Mes commandes";

  const refresh = document.createElement("button");
  refresh.type = "button";
  refresh.textContent = "Actualiser mes commandes";

  const notice = document.createElement("p");
  const list = document.createElement("div");

  panel.append(heading, refresh, notice, list);

  async function loadOrders() {
    list.textContent = "Chargement des commandes...";

    const { data, error } = await db.rpc("tiger_list_my_orders");

    if (error) {
      list.textContent = "Erreur : " + error.message;
      return;
    }

    list.replaceChildren();

    if (!data || data.length === 0) {
      list.textContent = "Aucune commande pour le moment.";
      return;
    }

    const labels = {
      pending: "En attente",
      accepted: "Acceptée par le vendeur",
      completed: "Réception confirmée",
      cancelled: "Annulée"
    };

    data.forEach(order => {
      const card = document.createElement("article");
      card.style.cssText =
        "padding:12px;margin-top:12px;border:1px solid #555;border-radius:8px;";

      const name = document.createElement("h4");
      name.textContent = order.product_name || "Produit";

      const person = document.createElement("p");
      const isSeller = order.seller_id === auth.user.id;

      person.textContent = isSeller
        ? "Acheteur : " + order.buyer_name
        : "Vendeur : " + order.seller_name;

      const statusText = document.createElement("p");
      statusText.textContent =
        "Statut : " + (labels[order.status] || order.status);

      card.append(name, person, statusText);

      if (isSeller && order.status === "pending") {
        const accept = document.createElement("button");
        accept.textContent = "Accepter la commande";

        accept.addEventListener("click", async () => {
          accept.disabled = true;

          const { error } = await db.rpc(
            "tiger_seller_update_order",
            {
              p_order_id: order.order_id,
              p_new_status: "accepted"
            }
          );

          if (error) {
            alert("Erreur : " + error.message);
            accept.disabled = false;
            return;
          }

          alert("Commande acceptée.");
          await loadOrders();
        });

        const cancel = document.createElement("button");
        cancel.textContent = "Refuser la commande";

        cancel.addEventListener("click", async () => {
          if (!confirm("Voulez-vous refuser cette commande ?")) return;

          const { error } = await db.rpc(
            "tiger_seller_update_order",
            {
              p_order_id: order.order_id,
              p_new_status: "cancelled"
            }
          );

          if (error) {
            alert("Erreur : " + error.message);
            return;
          }

          await loadOrders();
        });

        card.append(accept, cancel);
      }

      if (!isSeller && order.status === "accepted") {
        const confirmButton = document.createElement("button");
        confirmButton.textContent = "Confirmer la réception";

        confirmButton.addEventListener("click", async () => {
          if (!confirm("Avez-vous réellement reçu le produit ?")) return;

          const { error } = await db.rpc(
            "tiger_buyer_confirm_order",
            { p_order_id: order.order_id }
          );

          if (error) {
            alert("Erreur : " + error.message);
            return;
          }

          alert("Réception confirmée.");
          await loadOrders();
        });

        card.appendChild(confirmButton);
      }

      list.appendChild(card);
    });
  }

  refresh.addEventListener("click", loadOrders);
  await loadOrders();
}

/* 29. ADD ORDER BUTTONS TO MARKETPLACE */

const tigerOriginalDisplayProducts = displayProducts;

displayProducts = function(products) {
  tigerOriginalDisplayProducts(products);

  const grid = el("productGrid");
  if (!grid || !currentUserId) return;

  Array.from(grid.children).forEach((card, index) => {
    const product = products[index];

    if (
      !product ||
      product.seller_id === currentUserId ||
      product.status !== "published"
    ) return;

    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Commander ce produit";

    button.addEventListener("click", async () => {
      if (!confirm("Voulez-vous vraiment demander ce produit ?")) return;

      button.disabled = true;
      button.textContent = "Envoi en cours...";

      const { error } = await db.rpc(
        "tiger_request_product_order",
        { p_product_id: product.id }
      );

      if (error) {
        alert("Erreur : " + error.message);
        button.disabled = false;
        button.textContent = "Commander ce produit";
        return;
      }

      alert("Votre demande de commande a été envoyée.");
      await prepareTigerOrders();
    });

    card.appendChild(button);
  });
};

/* 30. INITIALIZE ORDERS */

db.auth.onAuthStateChange(() => {
  setTimeout(() => {
    prepareTigerOrders();
  }, 1000);
});

prepareTigerOrders();

