const words = {
  fr: {home:'Accueil',market:'Marketplace',chat:'Chat',account:'Compte',admin:'Administration'},
  en: {home:'Home',market:'Marketplace',chat:'Chat',account:'Account',admin:'Administration'},
  sw: {home:'Mwanzo',market:'Soko',chat:'Mazungumzo',account:'Akaunti',admin:'Usimamizi'},
  rn: {home:'Ahabanza',market:'Isoko',chat:'Ibiganiro',account:'Konti',admin:'Uburongozi'}
};

const lang = document.getElementById('lang');

lang.addEventListener('change', e => {
  document.querySelectorAll('[data-i]').forEach(x => {
    x.textContent = words[e.target.value][x.dataset.i];
  });
});

document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', e => {
    const target = document.querySelector(link.getAttribute('href'));
    if (target) {
      e.preventDefault();
      target.scrollIntoView({behavior:'smooth'});
    }
  });
});
