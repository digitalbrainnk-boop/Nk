const en = (navigator.language || '').startsWith('en')
const $ = (id) => document.getElementById(id)
document.documentElement.lang = en ? 'en' : 'fr'
let saved = []
try { saved = JSON.parse(localStorage.getItem('hmh-saved') || '[]') } catch { /* stockage bloqué */ }
$('title').textContent = en ? 'You are offline' : 'Vous êtes hors connexion'
$('hint').textContent = saved.length ? (en ? 'Here are your saved homes.' : 'Voici vos logements favoris.') : (en ? 'Homes you save will appear here.' : 'Les logements que vous sauvegardez apparaîtront ici.')
$('retry').textContent = en ? 'Try again' : 'Réessayer'
$('retry').onclick = () => location.reload()
for (const c of saved) {
  const li = document.createElement('li')
  if (c.photo) { const img = new Image(); img.src = c.photo; img.alt = ''; li.append(img) }
  const div = document.createElement('div')
  for (const [text, cls] of [[c.title, ''], [c.place, 's'], [`${c.rent} ${en ? '/ month' : '/ mois'}`, ''], [`${en ? 'Total to move in' : 'Total d’entrée'} : ${c.total}`, 's']]) {
    const p = document.createElement('p'); p.textContent = text; p.className = cls; div.append(p)
  }
  li.append(div); $('list').append(li)
}
