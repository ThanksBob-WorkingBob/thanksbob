// Le téléchargement qui correspond à cet ordinateur passe en premier, en plein.
const nav = navigator.userAgent, os = /Android|iPhone|iPad/.test(nav) ? '' : /Windows/.test(nav) ? 'win' : /Mac/.test(nav) ? 'mac' : /Linux/.test(nav) ? 'linux' : '';
const li = os && document.querySelector(`[data-os=${os}]`);
if (li) { li.parentNode.prepend(li); li.firstElementChild.className = 'btn'; }
