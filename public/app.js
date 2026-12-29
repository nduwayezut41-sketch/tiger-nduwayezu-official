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
