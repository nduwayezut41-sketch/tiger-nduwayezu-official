const words = {
  fr: {
    home: 'Accueil',
    market: 'Marketplace',
    chat: 'Chat',
    account: 'Compte',
    admin: 'Administration'
  },
  en: {
    home: 'Home',
    market: 'Marketplace',
    chat: 'Chat',
    account: 'Account',
    admin: 'Administration'
  },
  sw: {
    home: 'Mwanzo',
    market: 'Soko',
    chat: 'Mazungumzo',
    account: 'Akaunti',
    admin: 'Usimamizi'
  },
  rn: {
    home: 'Ahabanza',
    market: 'Isoko',
    chat: 'Ibiganiro',
    account: 'Konti',
    admin: 'Uburongozi'
  }
};

const lang = document.getElementById('lang');

if (lang) {
  lang.addEventListener('change', event => {
    const selected = words[event.target.value];

    document.querySelectorAll('[data-i]').forEach(element => {
      const key = element.dataset.i;

      if (selected && selected[key]) {
        element.textContent = selected[key];
      }
    });

    document.documentElement.lang = event.target.value;
  });
}

document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', event => {
    const target = document.querySelector(link.getAttribute('href'));

    if (target) {
      event.preventDefault();
      target.scrollIntoView({ behavior: 'smooth' });
    }
  });
});
// TIGER NDUWAYEZU OFFICIAL - Supabase connection
(async function () {
  const market = document.querySelector("#market");

  if (!window.supabase || !market) {
    console.error("Supabase cyangwa market section ntibibonetse.");
    return;
  }

  const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
  );

  const heading = document.createElement("h3");
  heading.textContent = "Ibicuruzwa biri ku rubuga";
  market.appendChild(heading);

  const message = document.createElement("p");
  message.textContent = "Turiko turarondera ibicuruzwa...";
  market.appendChild(message);

  const { data, error } = await db
    .from("products")
    .select("id, name, description, price, currency, location")
    .eq("status", "active")
    .order("created_at", { ascending: false });

  if (error) {
    message.textContent =
      "Ntivyashobotse kwerekana ibicuruzwa. Raba amategeko yo kuronka amakuru muri Supabase.";
    console.error(error);
    return;
  }

  message.textContent = data.length
    ? ""
    : "Nta bicuruzwa birashirwako ubu.";

  data.forEach(product => {
    const card = document.createElement("article");
    const name = document.createElement("h4");
    const description = document.createElement("p");
    const price = document.createElement("p");
    const location = document.createElement("p");

    name.textContent = product.name;
    description.textContent = product.description || "";
    price.textContent = `${product.price} ${product.currency || ""}`;
    location.textContent = product.location || "";

    card.append(name, description, price, location);
    market.appendChild(card);
  });
})();
