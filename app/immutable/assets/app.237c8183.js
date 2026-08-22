const SafeStorage = {
getItem(key) {
try { return localStorage.getItem(key); } catch (e) { return window._memoryStorage?.[key] || null; }
},
setItem(key, val) {
try { localStorage.setItem(key, val); } catch (e) { window._memoryStorage = window._memoryStorage || {}; window._memoryStorage[key] = val; }
},
removeItem(key) {
try { localStorage.removeItem(key); } catch (e) { if (window._memoryStorage) delete window._memoryStorage[key]; }
}
};
function getGuestId() {
let gid = SafeStorage.getItem('mirage_guest_id');
if (!gid) {
gid = 'g_' + Math.random().toString(36).substring(2, 9);
SafeStorage.setItem('mirage_guest_id', gid);
}
return gid;
}
function generateLoginToken() {
const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const part1 = Array.from({length: 3}, () => chars[Math.floor(Math.random() * chars.length)]).join('');
const part2 = Array.from({length: 3}, () => chars[Math.floor(Math.random() * chars.length)]).join('');
const part3 = Array.from({length: 3}, () => chars[Math.floor(Math.random() * chars.length)]).join('');
return `Token-${part1}-${part2}-${part3}`;
}
function ensureUserToken(user) {
if (user && !user.loginToken) {
user.loginToken = generateLoginToken();
}
return user;
}
let currentUser = ensureUserToken(JSON.parse(SafeStorage.getItem('mirage_user'))) || null;
let registeredUsers = JSON.parse(SafeStorage.getItem('mirage_registered_users')) || {
'sys1': '50.mirage'
};
let userAccounts = JSON.parse(SafeStorage.getItem('mirage_user_accounts')) || [];
userAccounts = userAccounts.map(acc => ensureUserToken(acc));
if (currentUser) {
SafeStorage.setItem('mirage_user', JSON.stringify(currentUser));
const existingIdx = userAccounts.findIndex(u => u.id === currentUser.id);
if (existingIdx !== -1) {
userAccounts[existingIdx] = currentUser;
} else {
userAccounts.push(currentUser);
}
}
SafeStorage.setItem('mirage_user_accounts', JSON.stringify(userAccounts));
let scripts = JSON.parse(SafeStorage.getItem('mirage_scripts')) || [
{
id: '1',
name: 'Infinite Yield Admin',
image: '',
code: 'loadstring(game:HttpGet("https://raw.githubusercontent.com/EdgeIY/infiniteyield/master/source"))()',
author: '50.mirage',
authorNickname: 'Edge',
authorId: 'sys1',
authorAvatar: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f47b.png',
date: '2026-03-01',
keySystem: false,
keyLink: '',
views: 14,
viewedBy: [],
comments: [{ authorId: 'sys1', author: '50.mirage', authorNickname: 'Edge', authorAvatar: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f47b.png', text: 'Works flawlessly!', date: '2026-03-02' }]
}
];
let scriptsLoadedFromServer = false;
let keyFilter = 'all';
function setKeyFilter(val) {
keyFilter = val;
updateKeyFilterButtons();
renderScripts();
}
function updateKeyFilterButtons() {
const map = { all: 'key-filter-all', on: 'key-filter-on', off: 'key-filter-off' };
Object.keys(map).forEach(k => {
const btn = document.getElementById(map[k]);
if (!btn) return;
btn.setAttribute('aria-pressed', k === keyFilter ? 'true' : 'false');
btn.className = k === keyFilter
? "px-2.5 py-1.5 text-[11px] font-bold rounded-lg transition min-h-[36px] accent-btn shadow-sm"
: "px-2.5 py-1.5 text-[11px] font-bold rounded-lg transition min-h-[36px] text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300";
});
}
function renderScriptSkeleton() {
const grid = document.getElementById('script-grid');
if (!grid) return;
const countEl = document.getElementById('script-count');
if (countEl) countEl.innerText = 'Loading...';
grid.innerHTML = Array.from({length: 4}).map(() => `
<div class="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm animate-pulse">
<div class="h-36 w-full bg-zinc-200 dark:bg-zinc-800"></div>
<div class="p-3.5 space-y-2">
<div class="h-3.5 w-2/3 bg-zinc-200 dark:bg-zinc-800 rounded"></div>
<div class="h-2.5 w-1/3 bg-zinc-200 dark:bg-zinc-800 rounded"></div>
</div>
</div>
`).join('');
}
function showSyncWarning(message) {
let banner = document.getElementById('sync-warning-banner');
if (!banner) {
banner = document.createElement('div');
banner.id = 'sync-warning-banner';
banner.style.cssText = 'position:sticky;top:0;z-index:60;background:#7f1d1d;color:#fff;font-size:12px;padding:8px 14px;text-align:center;font-family:sans-serif;';
document.body.prepend(banner);
}
banner.textContent = message;
banner.style.display = 'block';
}
function hideSyncWarning() {
const banner = document.getElementById('sync-warning-banner');
if (banner) banner.style.display = 'none';
}
async function loadScriptsFromServer() {
try {
const res = await fetch('/api/scripts', { cache: 'no-store' });
if (!res.ok) {
let detail = '';
try { detail = (await res.json()).error || ''; } catch (e2) {}
throw new Error(`HTTP ${res.status}${detail ? ': ' + detail : ''}`);
}
const data = await res.json();
if (Array.isArray(data.scripts)) {
scripts = data.scripts;
scriptsLoadedFromServer = true;
SafeStorage.setItem('mirage_scripts', JSON.stringify(scripts));
} else if (!scriptsLoadedFromServer) {
await syncScriptsToServer();
scriptsLoadedFromServer = true;
}
hideSyncWarning();
renderScripts();
renderDashboard();
} catch (e) {
showSyncWarning('⚠ Not connected to shared script storage (' + e.message + '). Showing local data only — uploads will not be visible to other devices until this is fixed.');
const cached = JSON.parse(SafeStorage.getItem('mirage_scripts'));
if (cached) scripts = cached;
renderScripts();
renderDashboard();
}
}
async function syncScriptsToServer() {
SafeStorage.setItem('mirage_scripts', JSON.stringify(scripts));
try {
const res = await fetch('/api/scripts', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ scripts })
});
if (!res.ok) {
let detail = '';
try { detail = (await res.json()).error || ''; } catch (e2) {}
throw new Error(`HTTP ${res.status}${detail ? ': ' + detail : ''}`);
}
hideSyncWarning();
} catch (e) {
showSyncWarning('⚠ Upload saved locally only (' + e.message + '). Other devices will not see it until shared storage is fixed.');
}
}
window.addEventListener('DOMContentLoaded', () => {
if (currentUser) {
registeredUsers[currentUser.id] = formatUsername(currentUser.username);
SafeStorage.setItem('mirage_registered_users', JSON.stringify(registeredUsers));
}
updateAuthUI();
updateKeyFilterButtons();
const sortMenuFirstCheck = document.querySelector('#sort-menu .sort-check');
if (sortMenuFirstCheck) sortMenuFirstCheck.classList.remove('hidden');
const keyMenuFirstCheck = document.querySelector('#key-menu .key-option-check');
if (keyMenuFirstCheck) keyMenuFirstCheck.classList.remove('hidden');
renderScriptSkeleton();
renderDashboard();
loadScriptsFromServer();
setInterval(loadScriptsFromServer, 8000);
});
function switchTab(tabId) {
['explore', 'upload', 'dashboard'].forEach(t => {
document.getElementById(`tab-${t}`).classList.add('hidden');
document.getElementById(`nav-${t}`).className = "flex-1 min-w-0 md:w-full flex items-center justify-center md:justify-start space-x-2 sm:space-x-2.5 px-2 sm:px-4 py-2.5 rounded-xl font-medium text-xs sm:text-sm transition text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/50 dark:hover:bg-zinc-900/50 whitespace-nowrap";
document.getElementById(`nav-${t}`).setAttribute('aria-current', 'false');
});
document.getElementById(`tab-${tabId}`).classList.remove('hidden');
document.getElementById(`nav-${tabId}`).className = "flex-1 min-w-0 md:w-full flex items-center justify-center md:justify-start space-x-2 sm:space-x-2.5 px-2 sm:px-4 py-2.5 rounded-xl font-medium text-xs sm:text-sm transition accent-btn shadow-sm whitespace-nowrap";
document.getElementById(`nav-${tabId}`).setAttribute('aria-current', 'true');
}
function toggleDarkMode() {
document.documentElement.classList.toggle('dark');
}
function openMenu(menu) {
if (!menu || !menu.classList.contains('hidden')) return;
menu.classList.remove('hidden');
requestAnimationFrame(() => requestAnimationFrame(() => menu.classList.add('menu-visible')));
}
function closeMenu(menu) {
if (!menu || menu.classList.contains('hidden')) return;
menu.classList.remove('menu-visible');
setTimeout(() => menu.classList.add('hidden'), 150);
}
function toggleDropdown(event, menuId, arrowId) {
if (event) event.stopPropagation();
const targetMenu = document.getElementById(menuId);
const targetArrow = document.getElementById(arrowId);
const isOpen = !targetMenu.classList.contains('hidden');
document.querySelectorAll('[id$="-menu"], #key-menu, #reg-month-menu, #reg-day-menu, #reg-year-menu').forEach(m => closeMenu(m));
document.querySelectorAll('[id$="-arrow"], #key-arrow, #reg-month-arrow, #reg-day-arrow, #reg-year-arrow').forEach(a => a.classList.remove('rotate-180'));
if (!isOpen) {
openMenu(targetMenu);
targetArrow.classList.add('rotate-180');
}
}
function closeAllDropdowns(event) {
if (!event.target.closest('[id*="custom-dropdown"]') && !event.target.closest('[id$="-menu"]')) {
document.querySelectorAll('[id$="-menu"], #key-menu, #reg-month-menu, #reg-day-menu, #reg-year-menu').forEach(m => closeMenu(m));
document.querySelectorAll('[id$="-arrow"], #key-arrow, #reg-month-arrow, #reg-day-arrow, #reg-year-arrow').forEach(a => a.classList.remove('rotate-180'));
}
}
function selectKeyOption(val) {
document.getElementById('selected-key-val').innerText = val;
document.getElementById('key-system-select').value = val;
document.querySelectorAll('.key-option-check').forEach(c => c.classList.add('hidden'));
const menu = document.getElementById('key-menu');
if (menu) {
menu.querySelectorAll('div[onclick^="selectKeyOption"]').forEach(row => {
if (row.textContent.trim().startsWith(val)) {
const check = row.querySelector('.key-option-check');
if (check) check.classList.remove('hidden');
}
});
}
closeMenu(menu);
document.getElementById('key-arrow').classList.remove('rotate-180');
toggleKeySystemInput(val);
}
function selectSortOption(event, val, label, icon) {
document.getElementById('selected-sort-val').innerText = label;
document.getElementById('sort-select').value = val;
const iconEl = document.getElementById('sort-selected-icon');
iconEl.className = `fa-solid ${icon} text-[11px] text-zinc-500`;
document.querySelectorAll('#sort-menu .sort-check').forEach(c => c.classList.add('hidden'));
event.currentTarget.querySelector('.sort-check').classList.remove('hidden');
closeMenu(document.getElementById('sort-menu'));
document.getElementById('sort-arrow').classList.remove('rotate-180');
renderScripts();
}
function filterRegYearOptions(query) {
const clean = query.trim();
document.querySelectorAll('.reg-year-option').forEach(el => {
el.classList.toggle('hidden', clean !== '' && !el.dataset.year.includes(clean));
});
}
function selectRegDropdown(type, val) {
document.getElementById(`selected-reg-${type}`).innerText = val;
document.getElementById(`reg-${type}-input`).value = val;
closeMenu(document.getElementById(`reg-${type}-menu`));
document.getElementById(`reg-${type}-arrow`).classList.remove('rotate-180');
}
function toggleKeySystemInput(val) {
const wrapper = document.getElementById('key-link-wrapper');
const linkInput = document.getElementById('script-key-link');
if (!wrapper || !linkInput) return;
if (val === 'On') {
wrapper.classList.remove('hidden');
wrapper.style.removeProperty('display');
linkInput.setAttribute('required', 'true');
} else {
wrapper.classList.add('hidden');
wrapper.style.display = 'none';
linkInput.removeAttribute('required');
linkInput.value = '';
}
}
function updateAuthUI() {
const container = document.getElementById('auth-container');
if (currentUser) {
const cleanUser = formatUsername(currentUser.username);
const displayNick = currentUser.nickname ? currentUser.nickname : cleanUser;
container.innerHTML = `
<div class="flex items-center space-x-2.5 cursor-pointer group" onclick="switchTab('dashboard')">
<img src="${currentUser.avatar}" alt="Avatar" class="w-8 h-8 rounded-full object-cover border border-zinc-400 dark:border-zinc-700 shadow-sm group-hover:scale-105 transition">
<div class="hidden sm:block text-left">
<div class="text-xs font-bold truncate max-w-[100px]">${escapeHtml(displayNick)}</div>
<div class="text-[10px] text-zinc-500 font-medium">@${escapeHtml(cleanUser)}</div>
</div>
</div>
`;
} else {
container.innerHTML = `
<button onclick="openAuthModal('login')" aria-label="Login or register" class="px-3.5 py-2 accent-btn text-xs font-semibold rounded-xl shadow-sm transition flex items-center space-x-1.5">
<i class="fa-solid fa-right-to-bracket"></i>
<span>Login / Register</span>
</button>
`;
}
}
function openAuthModal(initialTab = 'login') {
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
let daysHtml = '';
for (let i = 1; i <= 31; i++) daysHtml += `<div onclick="selectRegDropdown('day', '${i}')" class="px-3.5 py-2 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer transition">${i}</div>`;
let monthsHtml = '';
months.forEach(m => monthsHtml += `<div onclick="selectRegDropdown('month', '${m}')" class="px-3.5 py-2 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer transition">${m}</div>`);
let yearsHtml = '';
for (let y = 2026; y >= 1950; y--) yearsHtml += `<div onclick="selectRegDropdown('year', '${y}')" data-year="${y}" class="reg-year-option px-3.5 py-2 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer transition">${y}</div>`;
showModal("Account Access", `
<div class="space-y-4">
<div class="flex rounded-xl bg-zinc-100 dark:bg-zinc-800 p-1">
<button id="tab-btn-login" onclick="switchAuthModalTab('login')" class="flex-1 py-2 text-xs font-bold rounded-lg transition ${initialTab === 'login' ? 'accent-btn shadow-sm' : 'text-zinc-500'}">Login</button>
<button id="tab-btn-register" onclick="switchAuthModalTab('register')" class="flex-1 py-2 text-xs font-bold rounded-lg transition ${initialTab === 'register' ? 'accent-btn shadow-sm' : 'text-zinc-500'}">Register</button>
</div>
<div id="auth-form-login" class="${initialTab === 'login' ? '' : 'hidden'} space-y-3">
<div class="flex rounded-lg bg-zinc-100 dark:bg-zinc-800 p-1">
<button type="button" onclick="switchLoginMode('cred')" id="login-mode-cred-btn" class="flex-1 py-1.5 text-[11px] font-bold rounded-md accent-btn shadow-sm transition">Standard Login</button>
<button type="button" onclick="switchLoginMode('token')" id="login-mode-token-btn" class="flex-1 py-1.5 text-[11px] font-bold rounded-md text-zinc-500 transition">Token Login</button>
</div>
<form id="form-login-cred" onsubmit="handleLoginSubmit(event)" class="space-y-3">
<div>
<label class="block text-[11px] font-medium mb-1">Gmail or Username</label>
<input type="text" id="login-identifier" required placeholder="Gmail or Username" class="w-full px-3.5 py-2.5 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-zinc-500 transition">
</div>
<div>
<label class="block text-[11px] font-medium mb-1">Password</label>
<div class="relative">
<input type="password" id="login-password" required placeholder="••••••••" class="w-full px-3.5 py-2.5 pr-10 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-zinc-500 transition">
<button type="button" tabindex="-1" onclick="togglePasswordVisibility('login-password', this)" aria-label="Toggle password visibility" class="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition"><i class="fa-solid fa-eye text-xs"></i></button>
</div>
</div>
<button type="submit" class="w-full py-2.5 bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 font-semibold rounded-xl text-xs transition shadow-sm">Login to Account</button>
</form>
<form id="form-login-token" onsubmit="handleTokenLoginSubmit(event)" class="space-y-3 hidden">
<div>
<label class="block text-[11px] font-medium mb-1">Secret Login Token</label>
<input type="text" id="login-token-input" required placeholder="Token-XXX-XXX-XXX" class="w-full px-3.5 py-2.5 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono outline-none focus:ring-2 focus:ring-zinc-500 transition">
<p class="text-[10px] text-zinc-400 mt-1">Instant login without password.</p>
</div>
<button type="submit" class="w-full py-2.5 bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 font-semibold rounded-xl text-xs transition shadow-sm">Login with Token</button>
</form>
</div>
<div id="auth-form-register" class="${initialTab === 'register' ? '' : 'hidden'} space-y-3">
<form onsubmit="handleRegisterSubmit(event)" class="space-y-3">
<div>
<label class="block text-[11px] font-medium mb-1">Gmail</label>
<input type="email" id="reg-gmail" required placeholder="user@gmail.com" class="w-full px-3.5 py-2.5 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-zinc-500 transition">
</div>
<div>
<label class="block text-[11px] font-medium mb-1">Username (Max 32 chars)</label>
<input type="text" id="reg-username" maxlength="32" required placeholder="Username Here.." class="w-full px-3.5 py-2.5 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-zinc-500 transition font-mono">
</div>
<div>
<label class="block text-[11px] font-medium mb-1">Nickname (Max 32 chars)</label>
<input type="text" id="reg-nickname" maxlength="32" required placeholder="Nickname Here.." class="w-full px-3.5 py-2.5 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-zinc-500 transition">
</div>
<div>
<label class="block text-[11px] font-medium mb-1">Password</label>
<div class="relative">
<input type="password" id="reg-password" required oninput="updatePasswordStrength(this.value)" placeholder="••••••••" class="w-full px-3.5 py-2.5 pr-10 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-zinc-500 transition">
<button type="button" tabindex="-1" onclick="togglePasswordVisibility('reg-password', this)" aria-label="Toggle password visibility" class="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition"><i class="fa-solid fa-eye text-xs"></i></button>
</div>
<div id="reg-password-strength" class="hidden mt-1.5">
<div class="h-1 w-full bg-zinc-200 dark:bg-zinc-700 rounded-full overflow-hidden"><div id="reg-password-strength-bar" class="h-full transition-all duration-300" style="width:0%"></div></div>
<p id="reg-password-strength-label" class="text-[10px] mt-1 font-medium"></p>
</div>
</div>
<div>
<label class="block text-[11px] font-medium mb-1">Birth Date</label>
<div class="grid grid-cols-3 gap-2">
<div class="relative" id="custom-dropdown-container-month">
<div onclick="toggleDropdown(event, 'reg-month-menu', 'reg-month-arrow')" class="px-3 py-2 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs flex items-center justify-between cursor-pointer select-none">
<span id="selected-reg-month">Month</span>
<i id="reg-month-arrow" class="fa-solid fa-chevron-down text-[10px] text-zinc-400 transition-transform duration-300"></i>
</div>
<div id="reg-month-menu" class="absolute bottom-full left-0 right-0 mb-1 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl shadow-xl hidden z-50 max-h-40 overflow-y-auto">${monthsHtml}</div>
<input type="hidden" id="reg-month-input" value="January">
</div>
<div class="relative" id="custom-dropdown-container-day">
<div onclick="toggleDropdown(event, 'reg-day-menu', 'reg-day-arrow')" class="px-3 py-2 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs flex items-center justify-between cursor-pointer select-none">
<span id="selected-reg-day">Day</span>
<i id="reg-day-arrow" class="fa-solid fa-chevron-down text-[10px] text-zinc-400 transition-transform duration-300"></i>
</div>
<div id="reg-day-menu" class="absolute bottom-full left-0 right-0 mb-1 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl shadow-xl hidden z-50 max-h-40 overflow-y-auto">${daysHtml}</div>
<input type="hidden" id="reg-day-input" value="1">
</div>
<div class="relative" id="custom-dropdown-container-year">
<div onclick="toggleDropdown(event, 'reg-year-menu', 'reg-year-arrow')" class="px-3 py-2 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs flex items-center justify-between cursor-pointer select-none">
<span id="selected-reg-year">Year</span>
<i id="reg-year-arrow" class="fa-solid fa-chevron-down text-[10px] text-zinc-400 transition-transform duration-300"></i>
</div>
<div id="reg-year-menu" class="absolute bottom-full left-0 right-0 mb-1 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl shadow-xl hidden z-50 overflow-hidden"><input type="text" oninput="filterRegYearOptions(this.value)" onclick="event.stopPropagation()" placeholder="Search year..." class="w-full px-3 py-2 text-xs bg-zinc-100 dark:bg-zinc-800 border-b border-zinc-200 dark:border-zinc-700 outline-none sticky top-0"><div class="max-h-36 overflow-y-auto">${yearsHtml}</div></div>
<input type="hidden" id="reg-year-input" value="2000">
</div>
</div>
</div>
<button type="submit" class="w-full py-2.5 bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 font-semibold rounded-xl text-xs transition shadow-sm">Create Account</button>
</form>
</div>
</div>
`);
}
function togglePasswordVisibility(inputId, btn) {
const input = document.getElementById(inputId);
if (!input) return;
const icon = btn.querySelector('i');
if (input.type === 'password') {
input.type = 'text';
icon.classList.remove('fa-eye');
icon.classList.add('fa-eye-slash');
} else {
input.type = 'password';
icon.classList.remove('fa-eye-slash');
icon.classList.add('fa-eye');
}
}
function updatePasswordStrength(value) {
const wrap = document.getElementById('reg-password-strength');
const bar = document.getElementById('reg-password-strength-bar');
const label = document.getElementById('reg-password-strength-label');
if (!wrap || !bar || !label) return;
if (!value) {
wrap.classList.add('hidden');
return;
}
wrap.classList.remove('hidden');
let score = 0;
if (value.length >= 8) score++;
if (value.length >= 12) score++;
if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score++;
if (/[0-9]/.test(value)) score++;
if (/[^A-Za-z0-9]/.test(value)) score++;
const levels = [
{ pct: 20, color: '#ef4444', text: 'Very Weak' },
{ pct: 40, color: '#f97316', text: 'Weak' },
{ pct: 60, color: '#eab308', text: 'Fair' },
{ pct: 80, color: '#22c55e', text: 'Good' },
{ pct: 100, color: '#16a34a', text: 'Strong' }
];
const level = levels[Math.min(score, levels.length - 1)];
bar.style.width = level.pct + '%';
bar.style.backgroundColor = level.color;
label.textContent = level.text + ' Password';
label.style.color = level.color;
}
function switchLoginMode(mode) {
if (mode === 'cred') {
document.getElementById('form-login-cred').classList.remove('hidden');
document.getElementById('form-login-token').classList.add('hidden');
document.getElementById('login-mode-cred-btn').className = "flex-1 py-1.5 text-[11px] font-bold rounded-md accent-btn shadow-sm transition";
document.getElementById('login-mode-token-btn').className = "flex-1 py-1.5 text-[11px] font-bold rounded-md text-zinc-500 transition";
} else {
document.getElementById('form-login-token').classList.remove('hidden');
document.getElementById('form-login-cred').classList.add('hidden');
document.getElementById('login-mode-token-btn').className = "flex-1 py-1.5 text-[11px] font-bold rounded-md accent-btn shadow-sm transition";
document.getElementById('login-mode-cred-btn').className = "flex-1 py-1.5 text-[11px] font-bold rounded-md text-zinc-500 transition";
}
}
function switchAuthModalTab(tab) {
if (tab === 'login') {
document.getElementById('auth-form-login').classList.remove('hidden');
document.getElementById('auth-form-register').classList.add('hidden');
document.getElementById('tab-btn-login').className = "flex-1 py-2 text-xs font-bold rounded-lg transition accent-btn shadow-sm";
document.getElementById('tab-btn-register').className = "flex-1 py-2 text-xs font-bold rounded-lg transition text-zinc-500";
} else {
document.getElementById('auth-form-register').classList.remove('hidden');
document.getElementById('auth-form-login').classList.add('hidden');
document.getElementById('tab-btn-register').className = "flex-1 py-2 text-xs font-bold rounded-lg transition accent-btn shadow-sm";
document.getElementById('tab-btn-login').className = "flex-1 py-2 text-xs font-bold rounded-lg transition text-zinc-500";
}
}
function handleRegisterSubmit(e) {
e.preventDefault();
const gmail = document.getElementById('reg-gmail').value.trim();
const username = formatUsername(document.getElementById('reg-username').value);
const nickname = document.getElementById('reg-nickname').value.trim();
const password = document.getElementById('reg-password').value;
if (!username) {
showModal("Error", "Username cannot be empty.");
return;
}
if (username.length > 32 || nickname.length > 32) {
showModal("Error", "Username and Nickname must be 32 characters or less.");
return;
}
for (let id in registeredUsers) {
if (registeredUsers[id] === username) {
showModal("Username Taken", `
<div class="space-y-3 text-center">
<div class="w-12 h-12 bg-rose-500/10 text-rose-500 rounded-2xl flex items-center justify-center mx-auto text-lg shadow-sm">
<i class="fa-solid fa-triangle-exclamation"></i>
</div>
<h4 class="font-bold text-sm">Username Already Taken</h4>
<p class="text-xs text-zinc-500">The username "@${escapeHtml(username)}" is already in use. Please choose another one.</p>
<button onclick="openAuthModal('register')" class="w-full py-2.5 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold rounded-xl shadow-sm">Try Again</button>
</div>
`);
return;
}
}
const loginToken = generateLoginToken();
const newUser = {
id: 'usr_' + Date.now(),
gmail,
username,
nickname,
password,
loginToken,
avatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${username}`,
lastUsernameChange: Date.now()
};
userAccounts.push(newUser);
SafeStorage.setItem('mirage_user_accounts', JSON.stringify(userAccounts));
currentUser = newUser;
SafeStorage.setItem('mirage_user', JSON.stringify(currentUser));
registeredUsers[currentUser.id] = username;
SafeStorage.setItem('mirage_registered_users', JSON.stringify(registeredUsers));
updateAuthUI();
renderDashboard();
renderScripts();
switchTab('dashboard');
showModal("Success!", "Account registered successfully! Your secret Login Token has been generated.");
}
function handleLoginSubmit(e) {
e.preventDefault();
const identifier = document.getElementById('login-identifier').value.trim().toLowerCase();
const password = document.getElementById('login-password').value;
const found = userAccounts.find(u =>
(u.gmail.toLowerCase() === identifier || u.username.toLowerCase() === identifier) &&
u.password === password
);
if (!found) {
showModal("Login Failed", "Invalid Gmail/Username or password. Please check your credentials.");
return;
}
loginUserSession(found);
}
function handleTokenLoginSubmit(e) {
e.preventDefault();
const tokenInput = document.getElementById('login-token-input').value.trim();
const found = userAccounts.find(u => u.loginToken && u.loginToken.trim() === tokenInput);
if (!found) {
showModal("Login Failed", "Invalid Secret Login Token. Please check your token and try again.");
return;
}
loginUserSession(found);
}
function loginUserSession(user) {
currentUser = ensureUserToken(user);
SafeStorage.setItem('mirage_user', JSON.stringify(currentUser));
registeredUsers[currentUser.id] = formatUsername(currentUser.username);
SafeStorage.setItem('mirage_registered_users', JSON.stringify(registeredUsers));
updateAuthUI();
renderDashboard();
renderScripts();
switchTab('dashboard');
showModal("Welcome Back!", "Logged in successfully to your account.");
}
function formatUsername(raw) {
let lower = raw.toLowerCase().replace(/[^a-z0-9.]/g, '');
let parts = lower.split('.');
if (parts.length > 3) {
lower = parts.slice(0, 3).join('.');
}
return lower;
}
function getAutoBadge(name) {
const clean = name.trim();
const first = clean.charAt(0).toUpperCase() || 'M';
const last = clean.charAt(clean.length - 1).toUpperCase() || 'L';
return { first, last };
}
function clearSearch() {
const input = document.getElementById('search-input');
input.value = '';
input.focus();
renderScripts();
}
function renderScripts() {
const searchInput = document.getElementById('search-input');
const query = searchInput.value.toLowerCase();
const clearBtn = document.getElementById('search-input-clear');
if (clearBtn) clearBtn.classList.toggle('hidden', searchInput.value.length === 0);
const grid = document.getElementById('script-grid');
const sortSelect = document.getElementById('sort-select');
const sortMode = sortSelect ? sortSelect.value : 'newest';
let filtered = scripts.filter(s => s.name.toLowerCase().includes(query) || (s.author && s.author.toLowerCase().includes(query)) || (s.authorNickname && s.authorNickname.toLowerCase().includes(query)));
if (keyFilter === 'on') filtered = filtered.filter(s => s.keySystem);
if (keyFilter === 'off') filtered = filtered.filter(s => !s.keySystem);
if (sortMode === 'views') {
filtered = filtered.slice().sort((a, b) => (b.views || 0) - (a.views || 0));
} else if (sortMode === 'alpha') {
filtered = filtered.slice().sort((a, b) => a.name.localeCompare(b.name));
} else {
filtered = filtered.slice().sort((a, b) => new Date(b.date) - new Date(a.date));
}
document.getElementById('script-count').innerText = `${filtered.length} scripts online`;
if (filtered.length === 0) {
grid.innerHTML = `
<div class="col-span-full py-14 text-center space-y-3">
<div class="w-12 h-12 mx-auto rounded-2xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-400 text-lg">
<i class="fa-solid fa-magnifying-glass"></i>
</div>
<p class="text-zinc-500 text-xs font-medium">No scripts found matching your search.</p>
${query ? `<button onclick="clearSearch()" class="text-[11px] font-semibold accent-text hover:underline">Clear search</button>` : ''}
</div>`;
return;
}
grid.innerHTML = filtered.map(s => {
let imageHtml = '';
if (s.image && s.image.trim() !== '') {
imageHtml = `<img src="${s.image}" alt="Script Banner" class="w-full h-full object-cover group-hover:scale-105 transition duration-500" onerror="this.onerror=null; this.parentElement.innerHTML='${renderBadgeHtml(s.name)}'">`;
} else {
imageHtml = renderBadgeHtml(s.name);
}
let deleteBtnHtml = '';
if (currentUser && s.authorId === currentUser.id) {
deleteBtnHtml = `<button onclick="confirmDeleteScript('${s.id}')" class="px-3 py-2 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white text-xs font-semibold rounded-xl transition shadow-sm" title="Delete Script" aria-label="Delete script"><i class="fa-solid fa-trash text-[11px]"></i></button>`;
}
const displayName = s.authorNickname ? s.authorNickname : s.author;
const keyBadge = s.keySystem ? `<span class="absolute top-2 left-2 bg-amber-500/90 backdrop-blur-sm text-[10px] px-2 py-0.5 rounded-md text-white font-semibold shadow-sm"><i class="fa-solid fa-key mr-1"></i> Key System</span>` : '';
const viewsCount = s.views || 0;
return `
<div class="script-card bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm flex flex-col justify-between group hover:border-zinc-400 dark:hover:border-zinc-700 transition">
<div>
<div class="h-36 w-full overflow-hidden bg-zinc-100 dark:bg-zinc-800 relative cursor-pointer" onclick="openScriptDetails('${s.id}')">
${imageHtml}
${keyBadge}
<span class="absolute bottom-2 right-2 bg-zinc-950/80 backdrop-blur-sm text-[10px] px-2 py-0.5 rounded-md text-zinc-300 font-mono">Lua</span>
</div>
<div class="p-3.5 space-y-1.5">
<h3 class="font-bold text-sm truncate cursor-pointer hover:underline" onclick="openScriptDetails('${s.id}')">${s.name}</h3>
<div class="flex items-center justify-between text-[11px] text-zinc-500 font-medium">
<div class="flex items-center space-x-1.5 cursor-pointer hover:underline" onclick="viewAuthorProfile('${s.authorId}', '${s.author}', '${s.authorNickname || s.author}', '${s.authorAvatar || 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f47b.png'}')">
<img src="${s.authorAvatar || 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f47b.png'}" class="w-4 h-4 rounded-full object-cover">
<span class="truncate max-w-[90px]">${escapeHtml(displayName)}</span>
</div>
<div class="flex items-center space-x-3">
<span class="flex items-center space-x-1" title="Views"><i class="fa-solid fa-eye text-[10px]"></i> <span>${viewsCount}</span></span>
<span>${s.date}</span>
</div>
</div>
</div>
</div>
<div class="p-3.5 pt-0 flex gap-2">
<button onclick="openScriptDetails('${s.id}')" class="flex-1 py-2 bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-semibold rounded-xl transition flex items-center justify-center space-x-1.5 shadow-sm">
<i class="fa-solid fa-eye text-[11px]"></i>
<span>View</span>
</button>
${deleteBtnHtml}
</div>
</div>
`;
}).join('');
}
function renderBadgeHtml(name) {
const badge = getAutoBadge(name);
return `
<div class="w-full h-full bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center group-hover:scale-105 transition duration-500">
<span class="text-3xl font-bold text-zinc-700 dark:text-zinc-300 font-mono tracking-wider">${badge.first}${badge.last}</span>
</div>
`;
}
let imagePreviewTimeout;
function updateImagePreview(url) {
clearTimeout(imagePreviewTimeout);
const wrap = document.getElementById('script-image-preview-wrap');
const img = document.getElementById('script-image-preview');
if (!wrap || !img) return;
const clean = url.trim();
if (!clean) {
wrap.classList.add('hidden');
return;
}
imagePreviewTimeout = setTimeout(() => {
img.src = clean;
wrap.classList.remove('hidden');
}, 400);
}
function validateLuaCode(code) {
const clean = code.trim();
if (!clean) return { valid: false, message: "Code cannot be empty." };
const isCasualText = !clean.includes("loadstring") &&
!clean.includes("print") &&
!clean.includes("game") &&
!clean.includes("local") &&
!clean.includes("function") &&
!clean.includes("if") &&
!clean.includes("math") &&
!clean.includes("table") &&
!clean.includes("string") &&
!clean.includes("coroutine") &&
!clean.includes("require") &&
!clean.includes("getgenv");
if (isCasualText || clean.toLowerCase() === "hi" || clean.length < 5) {
return { valid: false, message: "Strict Validation Error: Only genuine Lua code or loadstrings are accepted. Plain casual messages like 'Hi' are blocked." };
}
return { valid: true };
}
async function handleUpload(e) {
e.preventDefault();
if (!currentUser) {
showModal("Authentication Required", "Please login or register to upload scripts to Mirage Hub.");
return;
}
const name = document.getElementById('script-name').value.trim();
const image = document.getElementById('script-image').value.trim();
const code = document.getElementById('script-code').value;
const keySystemVal = document.getElementById('key-system-select').value;
const keyLink = document.getElementById('script-key-link').value.trim();
const check = validateLuaCode(code);
if (!check.valid) {
showModal("Validation Failed", check.message);
return;
}
const submitBtn = document.querySelector('#upload-form button[type="submit"]');
setButtonLoading(submitBtn, true, 'Publishing...');
const cleanAuthor = formatUsername(currentUser.username);
const cleanNickname = currentUser.nickname ? currentUser.nickname : cleanAuthor;
const newScript = {
id: 's_' + Date.now(),
name,
image,
code,
author: cleanAuthor,
authorNickname: cleanNickname,
authorId: currentUser.id,
authorAvatar: currentUser.avatar,
date: new Date().toISOString().split('T')[0],
keySystem: keySystemVal === 'On',
keyLink: keySystemVal === 'On' ? keyLink : '',
views: 0,
viewedBy: [],
comments: []
};
scripts.unshift(newScript);
await syncScriptsToServer();
setButtonLoading(submitBtn, false);
document.getElementById('upload-form').reset();
selectKeyOption('Off');
document.getElementById('script-name-counter').innerText = '0/60';
const codeCounterEl = document.getElementById('script-code-counter');
if (codeCounterEl) codeCounterEl.innerText = '0 characters';
document.getElementById('script-image-preview-wrap').classList.add('hidden');
switchTab('explore');
renderScripts();
showModal("Success!", "Your script was successfully verified and published to Mirage Hub.");
}
function confirmDeleteScript(id) {
showModal("Confirm Deletion", `
<div class="space-y-4 text-center">
<p class="text-xs text-zinc-500 font-medium">Are you sure you want to delete this uploaded script? This action cannot be undone.</p>
<div class="flex gap-2">
<button onclick="closeModal()" class="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl transition shadow-sm">Cancel</button>
<button onclick="deleteScript('${id}')" class="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl transition shadow-sm">Confirm</button>
</div>
</div>
`);
}
function deleteScript(id) {
scripts = scripts.filter(s => s.id !== id);
syncScriptsToServer();
closeModal();
renderScripts();
renderDashboard();
showToast("Script removed");
}
function handleCopyAction(scriptId, encodedCode, hasKeySystem, encodedKeyLink) {
if (hasKeySystem) {
const keyLink = decodeURIComponent(encodedKeyLink);
showModal("Key System Required", `
<div class="space-y-4 text-center">
<p class="text-xs text-zinc-500 font-medium">This script is protected by a Key System. Please get your key first to unlock the loadstring.</p>
<div class="flex flex-col gap-2.5">
<a href="${keyLink}" target="_blank" class="w-full py-3 bg-amber-500 hover:bg-amber-600 text-white font-semibold rounded-xl text-xs transition shadow-sm flex items-center justify-center space-x-2">
<i class="fa-solid fa-key"></i>
<span>Get Script Key</span>
</a>
<button onclick="executeCopy('${encodedCode}')" class="w-full py-2.5 bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 font-semibold rounded-xl text-xs transition">Already Have Key / Copy Anyway</button>
</div>
</div>
`);
} else {
executeCopy(encodedCode);
}
}
function executeCopy(encodedCode) {
const code = decodeURIComponent(encodedCode);
const textArea = document.createElement("textarea");
textArea.value = code;
document.body.appendChild(textArea);
textArea.select();
try {
document.execCommand('copy');
showToast("Loadstring copied to clipboard");
} catch (err) {
showToast("Failed to copy loadstring", "error");
}
document.body.removeChild(textArea);
}
function openScriptDetails(id) {
const script = scripts.find(s => s.id === id);
if (!script) return;
const viewerId = currentUser ? currentUser.id : getGuestId();
const isOwnScript = currentUser && script.authorId && currentUser.id === script.authorId;
if (!script.viewedBy) script.viewedBy = [];
if (!script.views) script.views = script.viewedBy.length || 0;
if (!isOwnScript && !script.viewedBy.includes(viewerId)) {
script.viewedBy.push(viewerId);
script.views += 1;
syncScriptsToServer();
renderScripts();
}
let bannerContent = script.image && script.image.trim() !== ''
? `<img src="${script.image}" class="w-full h-40 object-cover rounded-xl shadow-sm" onerror="this.style.display='none'">`
: `<div class="w-full h-28 rounded-xl flex items-center justify-center bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-mono text-4xl font-bold tracking-widest shadow-inner">${getAutoBadge(script.name).first}${getAutoBadge(script.name).last}</div>`;
const displayAuthorName = script.authorNickname ? script.authorNickname : script.author;
const keySystemNotice = script.keySystem ? `<div class="bg-amber-500/10 border border-amber-500/30 text-amber-500 p-2.5 rounded-xl text-xs flex items-center justify-between"><span class="font-semibold"><i class="fa-solid fa-key mr-1.5"></i> Key System</span><a href="${script.keyLink}" target="_blank" class="px-3 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded-lg font-semibold transition">Get Key</a></div>` : '';
showModal(script.name, `
<div class="space-y-4">
${bannerContent}
${keySystemNotice}
<div class="flex items-center justify-between bg-zinc-100 dark:bg-zinc-800/50 p-3 rounded-xl border border-zinc-200/50 dark:border-zinc-800/50">
<div class="flex items-center space-x-2.5 cursor-pointer group" onclick="viewAuthorProfile('${script.authorId}', '${script.author}', '${script.authorNickname || script.author}', '${script.authorAvatar || 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f47b.png'}');">
<img src="${script.authorAvatar || 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f47b.png'}" class="w-8 h-8 rounded-full object-cover border border-zinc-300 dark:border-zinc-700 shadow-sm group-hover:scale-105 transition">
<div>
<div class="font-bold text-xs hover:underline">${escapeHtml(displayAuthorName)}</div>
<div class="text-[10px] text-zinc-500 font-medium">Uploaded ${script.date} • <i class="fa-solid fa-eye ml-1"></i> ${script.views} Views</div>
</div>
</div>
<button onclick="handleCopyAction('${script.id}', '${encodeURIComponent(script.code)}', ${script.keySystem}, '${encodeURIComponent(script.keyLink || '')}')" class="px-3.5 py-1.5 accent-btn rounded-xl text-xs font-semibold shadow-sm transition flex items-center gap-1.5"><i class="fa-solid fa-copy text-[11px]"></i><span>Copy Loadstring</span></button>
</div>
<div class="space-y-1.5">
<label class="block font-bold text-[11px] uppercase tracking-wider text-zinc-400">Lua Code / Source</label>
<div class="bg-zinc-950 text-zinc-200 p-3.5 rounded-xl font-mono text-xs overflow-x-auto max-h-48 leading-relaxed select-all shadow-inner">${escapeHtml(script.code)}</div>
</div>
<div class="space-y-3 pt-3 border-t border-zinc-200 dark:border-zinc-800">
<h4 class="font-bold text-xs">Community Comments (${script.comments ? script.comments.length : 0})</h4>
<div class="space-y-2 max-h-64 overflow-y-auto pr-1">
${script.comments && script.comments.length > 0 ? script.comments.map((c, idx) => {
const isCreator = c.authorId === script.authorId;
const cleanCommentAuthor = c.authorNickname ? c.authorNickname : formatUsername(c.author);
const authorDisplay = isCreator ? `${cleanCommentAuthor} (Created this Script)` : cleanCommentAuthor;
const creatorBadgeClass = isCreator ? 'text-indigo-500 dark:text-indigo-400 font-bold' : 'text-zinc-500 dark:text-zinc-400 font-semibold';
const repliesHtml = c.replies && c.replies.length > 0 ? c.replies.map(r => {
const rIsCreator = r.authorId === script.authorId;
const cleanReplyAuthor = r.authorNickname ? r.authorNickname : formatUsername(r.author);
const replyAuthorDisplay = rIsCreator ? `${cleanReplyAuthor} (Created this Script)` : cleanReplyAuthor;
const replyBadgeClass = rIsCreator ? 'text-indigo-500 dark:text-indigo-400 font-bold' : 'text-zinc-500 dark:text-zinc-400 font-semibold';
return `
<div class="flex items-start gap-2 pl-4 sm:pl-7 mt-2 border-l-2 border-zinc-200 dark:border-zinc-700">
<img src="${r.authorAvatar || 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f47b.png'}" class="w-4 h-4 rounded-full object-cover shadow-sm mt-0.5 flex-shrink-0 cursor-pointer" onclick="viewAuthorProfile('${r.authorId || ''}', '${r.author}', '${r.authorNickname || r.author}', '${r.authorAvatar || 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f47b.png'}')">
<div class="flex-1 min-w-0">
<div class="flex items-center justify-between gap-2">
<span class="text-[10px] ${replyBadgeClass} truncate">${escapeHtml(replyAuthorDisplay)}</span>
<span class="text-[9px] text-zinc-400 font-medium flex-shrink-0">${r.date}</span>
</div>
<p class="text-[11px] text-zinc-800 dark:text-zinc-200 break-words">${escapeHtml(r.text)}</p>
</div>
</div>
`;
}).join('') : '';
return `
<div class="bg-zinc-100 dark:bg-zinc-800/50 p-2.5 rounded-xl text-xs space-y-1 border border-zinc-200/30 dark:border-zinc-800/30">
<div class="flex items-center justify-between gap-2">
<div class="flex items-center space-x-2 cursor-pointer group min-w-0" onclick="viewAuthorProfile('${c.authorId || ''}', '${c.author}', '${c.authorNickname || c.author}', '${c.authorAvatar || 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f47b.png'}')">
<img src="${c.authorAvatar || 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f47b.png'}" class="w-5 h-5 rounded-full object-cover shadow-sm group-hover:scale-105 transition flex-shrink-0">
<span class="text-[10px] ${creatorBadgeClass} hover:underline truncate">${escapeHtml(authorDisplay)}</span>
</div>
<span class="text-[10px] text-zinc-400 font-medium flex-shrink-0">${c.date}</span>
</div>
<p class="text-zinc-800 dark:text-zinc-200 pl-7 break-words">${escapeHtml(c.text)}</p>
<div class="pl-7">
<button onclick="toggleReplyBox(${idx})" class="text-[10px] font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition min-h-[24px]"><i class="fa-solid fa-reply mr-1"></i>Reply</button>
</div>
${repliesHtml}
<div id="reply-box-${idx}" class="hidden pl-4 sm:pl-7 pt-1.5 flex gap-1.5">
<input type="text" id="reply-input-${idx}" placeholder="Reply to ${escapeHtml(cleanCommentAuthor)}..." class="flex-1 min-w-0 px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-lg text-[11px] outline-none focus:ring-2 focus:ring-zinc-500 transition">
<button onclick="postReply('${script.id}', ${idx})" class="px-2.5 py-1.5 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-lg text-[10px] font-semibold transition shadow-sm flex-shrink-0">Send</button>
</div>
</div>
`;
}).join('') : '<p class="text-[11px] text-zinc-500 italic font-medium">No comments yet. Be the first to review!</p>'}
</div>
<div class="flex gap-2">
<input type="text" id="comment-input" placeholder="Write a comment..." class="flex-1 min-w-0 px-3 py-2 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-zinc-500 transition">
<button onclick="postComment('${script.id}')" class="px-3.5 py-2 bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 rounded-xl text-xs font-semibold transition shadow-sm flex-shrink-0">Post</button>
</div>
</div>
</div>
`);
}
function postComment(scriptId) {
const input = document.getElementById('comment-input');
const text = input.value.trim();
if (!text) return;
if (!currentUser) {
SafeStorage.setItem('mirage_pending_comment_script', scriptId);
openAuthModal('login');
return;
}
const script = scripts.find(s => s.id === scriptId);
if (!script) return;
const cleanCommenter = formatUsername(currentUser.username);
const commenterNick = currentUser.nickname ? currentUser.nickname : cleanCommenter;
if (!script.comments) script.comments = [];
script.comments.push({
authorId: currentUser.id,
author: cleanCommenter,
authorNickname: commenterNick,
authorAvatar: currentUser.avatar,
text,
date: new Date().toISOString().split('T')[0]
});
syncScriptsToServer();
input.value = '';
openScriptDetails(scriptId);
renderScripts();
}
function toggleReplyBox(idx) {
const box = document.getElementById(`reply-box-${idx}`);
if (!box) return;
box.classList.toggle('hidden');
if (!box.classList.contains('hidden')) {
const input = document.getElementById(`reply-input-${idx}`);
if (input) input.focus();
}
}
function postReply(scriptId, idx) {
const input = document.getElementById(`reply-input-${idx}`);
if (!input) return;
const text = input.value.trim();
if (!text) return;
if (!currentUser) {
SafeStorage.setItem('mirage_pending_comment_script', scriptId);
openAuthModal('login');
return;
}
const script = scripts.find(s => s.id === scriptId);
if (!script || !script.comments || !script.comments[idx]) return;
const cleanCommenter = formatUsername(currentUser.username);
const commenterNick = currentUser.nickname ? currentUser.nickname : cleanCommenter;
if (!script.comments[idx].replies) script.comments[idx].replies = [];
script.comments[idx].replies.push({
authorId: currentUser.id,
author: cleanCommenter,
authorNickname: commenterNick,
authorAvatar: currentUser.avatar,
text,
date: new Date().toISOString().split('T')[0]
});
syncScriptsToServer();
openScriptDetails(scriptId);
renderScripts();
}
function viewAuthorProfile(authorId, authorName, authorNickname, authorAvatar) {
const cleanAuthorName = formatUsername(authorName);
const displayProfileName = authorNickname ? authorNickname : cleanAuthorName;
const authorScripts = scripts.filter(s => s.authorId === authorId || s.author === authorName || s.author === cleanAuthorName);
showModal(displayProfileName + "'s Profile", `
<div class="space-y-4 text-center">
<img src="${authorAvatar}" class="w-20 h-20 rounded-full object-cover mx-auto border-2 border-zinc-300 dark:border-zinc-700 shadow-md">
<div>
<h3 class="text-base font-bold">${escapeHtml(displayProfileName)}</h3>
<p class="text-[11px] text-zinc-500 font-medium">@${escapeHtml(cleanAuthorName)} • ${authorScripts.length} scripts published</p>
</div>
<div class="space-y-2 text-left">
<h4 class="font-bold text-[11px] uppercase tracking-wider text-zinc-400">Scripts by ${escapeHtml(displayProfileName)}</h4>
<div class="space-y-1.5 max-h-48 overflow-y-auto pr-1">
${authorScripts.length > 0 ? authorScripts.map(s => `
<div class="bg-zinc-100 dark:bg-zinc-800 p-2.5 rounded-xl flex items-center justify-between text-xs border border-zinc-200/50 dark:border-zinc-700/50">
<span class="font-semibold truncate max-w-[180px]">${s.name}</span>
<button onclick="closeModal(); openScriptDetails('${s.id}')" class="px-2.5 py-1 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-[11px] rounded-lg shadow-sm hover:opacity-90 transition">View</button>
</div>
`).join('') : '<p class="text-[11px] text-zinc-500 italic font-medium">No public scripts found.</p>'}
</div>
</div>
</div>
`);
}
function renderDashboard() {
const container = document.getElementById('dashboard-content');
if (!currentUser) {
container.innerHTML = `
<div class="text-center py-10 space-y-3">
<div class="w-14 h-14 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 rounded-2xl flex items-center justify-center mx-auto text-xl shadow-sm">
<i class="fa-solid fa-user-lock"></i>
</div>
<h3 class="text-base font-bold">Authentication Required</h3>
<p class="text-xs text-zinc-500 max-w-xs mx-auto font-medium">Login or register an account to customize your profile avatar, username, and nickname.</p>
<button onclick="openAuthModal('login')" class="inline-flex items-center space-x-2 px-5 py-2.5 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-xl font-semibold text-xs shadow-sm transition">
<i class="fa-solid fa-right-to-bracket"></i>
<span>Login / Register</span>
</button>
</div>
`;
return;
}
const cleanHandle = formatUsername(currentUser.username);
const currentNickname = currentUser.nickname ? currentUser.nickname : cleanHandle;
const userToken = currentUser.loginToken || generateLoginToken();
currentUser.loginToken = userToken;
SafeStorage.setItem('mirage_user', JSON.stringify(currentUser));
const userScripts = scripts.filter(s => s.authorId === currentUser.id);
const totalViews = userScripts.reduce((sum, s) => sum + (s.views || 0), 0);
container.innerHTML = `
<div class="flex flex-col sm:flex-row items-center space-y-3 sm:space-y-0 sm:space-x-4 pb-5 border-b border-zinc-200 dark:border-zinc-800">
<img id="dashboard-avatar-preview" src="${currentUser.avatar}" alt="Avatar" class="w-16 h-16 rounded-full object-cover border-2 border-zinc-300 dark:border-zinc-700 shadow-md">
<div class="text-center sm:text-left space-y-0.5">
<h3 id="dashboard-nickname-preview" class="text-base font-bold">${escapeHtml(currentNickname)}</h3>
<p id="dashboard-handle-preview" class="text-[11px] text-zinc-500 font-medium">@${escapeHtml(cleanHandle)}</p>
<span class="inline-block px-2 py-0.5 bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 text-[10px] font-semibold rounded-md">Verified Session</span>
</div>
</div>
<div class="grid grid-cols-2 gap-3">
<div class="bg-zinc-100 dark:bg-zinc-800 p-3.5 rounded-xl border border-zinc-200/50 dark:border-zinc-700/50 text-center">
<div class="text-lg font-bold">${userScripts.length}</div>
<div class="text-[10px] text-zinc-500 font-medium uppercase tracking-wide">Scripts Published</div>
</div>
<div class="bg-zinc-100 dark:bg-zinc-800 p-3.5 rounded-xl border border-zinc-200/50 dark:border-zinc-700/50 text-center">
<div class="text-lg font-bold">${totalViews}</div>
<div class="text-[10px] text-zinc-500 font-medium uppercase tracking-wide">Total Views</div>
</div>
</div>
<div class="space-y-3 bg-zinc-100/50 dark:bg-zinc-800/40 p-4 rounded-2xl border border-zinc-200/60 dark:border-zinc-700/60">
<div class="flex justify-between items-center">
<h4 class="font-bold text-xs"><i class="fa-solid fa-key text-amber-500 mr-1.5"></i> Secret Login Token</h4>
<span class="text-[10px] text-zinc-400 font-medium">Private (Do not share)</span>
</div>
<div class="flex items-center gap-2">
<input type="password" id="secret-token-field" readonly value="${userToken}" class="w-full px-3.5 py-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono outline-none">
<button onclick="toggleTokenVisibility()" aria-label="Toggle token visibility" class="px-3.5 py-2 bg-zinc-200 dark:bg-zinc-700 hover:bg-zinc-300 dark:hover:bg-zinc-600 rounded-xl text-xs font-semibold transition" title="Toggle Visibility">
<i id="token-eye-icon" class="fa-solid fa-eye"></i>
</button>
<button onclick="copySecretToken('${userToken}', this)" class="px-3.5 py-2 bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 rounded-xl text-xs font-semibold transition shadow-sm" title="Copy Token">
<i class="fa-solid fa-copy"></i>
</button>
</div>
</div>
<div class="space-y-3">
<h4 class="font-bold text-xs">Profile Settings</h4>
<div class="space-y-2">
<div class="flex items-center justify-between bg-zinc-100 dark:bg-zinc-800 p-3 rounded-xl border border-zinc-200/50 dark:border-zinc-700/50">
<div>
<div class="text-[10px] text-zinc-400 font-medium">Account Username</div>
<div class="text-xs font-bold font-mono">@${escapeHtml(cleanHandle)}</div>
</div>
<button onclick="openChangeUsernameModal()" class="px-3 py-1.5 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold rounded-xl shadow-sm hover:opacity-90 transition">Change Username</button>
</div>
<div class="flex items-center justify-between bg-zinc-100 dark:bg-zinc-800 p-3 rounded-xl border border-zinc-200/50 dark:border-zinc-700/50">
<div>
<div class="text-[10px] text-zinc-400 font-medium">Display Nickname</div>
<div class="text-xs font-bold">${escapeHtml(currentNickname)}</div>
</div>
<button onclick="openChangeNicknameModal()" class="px-3 py-1.5 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold rounded-xl shadow-sm hover:opacity-90 transition">Change Nickname</button>
</div>
<div class="flex items-center justify-between bg-zinc-100 dark:bg-zinc-800 p-3 rounded-xl border border-zinc-200/50 dark:border-zinc-700/50">
<div>
<div class="text-[10px] text-zinc-400 font-medium">Profile Picture</div>
<div class="text-xs font-semibold">Custom Gallery Image</div>
</div>
<label class="cursor-pointer px-3 py-1.5 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold rounded-xl shadow-sm hover:opacity-90 transition">
<span>Upload PFP</span>
<input type="file" accept="image/*" onchange="handleGalleryAvatarUpload(event)" class="hidden">
</label>
</div>
<div class="flex items-center justify-between bg-zinc-100 dark:bg-zinc-800 p-3 rounded-xl border border-zinc-200/50 dark:border-zinc-700/50">
<div>
<div class="text-[10px] text-zinc-400 font-medium">Account Password</div>
<div class="text-xs font-semibold">••••••••</div>
</div>
<button onclick="openChangePasswordModal()" class="px-3 py-1.5 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold rounded-xl shadow-sm hover:opacity-90 transition">Change Password</button>
</div>
</div>
</div>
<div class="space-y-3 pt-3 border-t border-zinc-200 dark:border-zinc-800">
<h4 class="font-bold text-xs">Your Uploaded Scripts (${userScripts.length})</h4>
<div class="space-y-2 max-h-40 overflow-y-auto pr-1">
${userScripts.length > 0 ? userScripts.map(s => `
<div class="bg-zinc-100 dark:bg-zinc-800 p-2.5 rounded-xl flex items-center justify-between text-xs border border-zinc-200/50 dark:border-zinc-700/50">
<span class="font-semibold truncate max-w-[180px]">${s.name}</span>
<div class="flex gap-1.5">
<button onclick="openScriptDetails('${s.id}')" class="px-2.5 py-1 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-[11px] rounded-lg shadow-sm hover:opacity-90 transition">View</button>
<button onclick="confirmDeleteScript('${s.id}')" class="px-2.5 py-1 bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white text-[11px] rounded-lg transition">Delete</button>
</div>
</div>
`).join('') : '<p class="text-[11px] text-zinc-500 italic font-medium">You haven\'t uploaded any scripts yet.</p>'}
</div>
</div>
<div class="pt-5 border-t border-zinc-200 dark:border-zinc-800 flex justify-between items-center">
<div>
<h4 class="font-bold text-xs text-rose-500">Sign Out</h4>
<p class="text-[10px] text-zinc-500 font-medium">Disconnect active session.</p>
</div>
<button onclick="confirmLogout()" class="px-3.5 py-1.5 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white text-xs font-semibold rounded-xl transition shadow-sm">Logout</button>
</div>
`;
}
function openChangeUsernameModal() {
const cleanHandle = formatUsername(currentUser.username);
showModal("Change Username", `
<div class="space-y-4">
<p class="text-xs text-zinc-500 font-medium">Account username can be changed once every 7 days (Max 32 characters).</p>
<div>
<label class="block text-[11px] font-medium mb-1">New Username</label>
<input type="text" id="modal-edit-username" maxlength="32" value="${escapeHtml(cleanHandle)}" placeholder="Username Here.." oninput="checkModalUsernameInput(this)" class="w-full px-3.5 py-2.5 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-zinc-500 transition font-mono">
<p id="modal-username-warn" class="text-rose-500 text-[10px] mt-1 font-medium hidden">Please. Put a username</p>
</div>
<div class="flex gap-2 pt-2">
<button type="button" onclick="closeModal()" class="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-xl text-xs transition shadow-sm">Cancel</button>
<button type="button" onclick="confirmChangeUsername()" class="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-xs transition shadow-sm">Confirm</button>
</div>
</div>
`);
checkModalUsernameInput(document.getElementById('modal-edit-username'));
}
function checkModalUsernameInput(inputEl) {
const warnEl = document.getElementById('modal-username-warn');
const cleanVal = formatUsername(inputEl.value);
if (!cleanVal) {
warnEl.classList.remove('hidden');
warnEl.innerText = "Please. Put a username";
return;
}
if (currentUser && cleanVal !== formatUsername(currentUser.username)) {
const COOLDOWN = 7 * 24 * 60 * 60 * 1000;
if (currentUser.lastUsernameChange && (Date.now() - currentUser.lastUsernameChange < COOLDOWN)) {
const remainingDays = Math.ceil((COOLDOWN - (Date.now() - currentUser.lastUsernameChange)) / (1000 * 60 * 60 * 24));
warnEl.classList.remove('hidden');
warnEl.innerText = `Cooldown active! You must wait ${remainingDays} more day(s) to change it.`;
return;
}
}
warnEl.classList.add('hidden');
}
function confirmChangeUsername() {
const inputEl = document.getElementById('modal-edit-username');
const warnEl = document.getElementById('modal-username-warn');
const modalBox = document.getElementById('modal-box');
checkModalUsernameInput(inputEl);
if (!warnEl.classList.contains('hidden')) {
modalBox.classList.remove('animate-shake');
void modalBox.offsetWidth;
modalBox.classList.add('animate-shake');
return;
}
const cleanVal = formatUsername(inputEl.value);
if (cleanVal.length > 32) {
warnEl.classList.remove('hidden');
warnEl.innerText = "Username cannot exceed 32 characters.";
modalBox.classList.remove('animate-shake');
void modalBox.offsetWidth;
modalBox.classList.add('animate-shake');
return;
}
for (let id in registeredUsers) {
if (registeredUsers[id] === cleanVal && id !== currentUser.id) {
warnEl.classList.remove('hidden');
warnEl.innerText = "Username already taken.";
modalBox.classList.remove('animate-shake');
void modalBox.offsetWidth;
modalBox.classList.add('animate-shake');
return;
}
}
delete registeredUsers[currentUser.id];
if (cleanVal !== formatUsername(currentUser.username)) {
currentUser.lastUsernameChange = Date.now();
}
currentUser.username = cleanVal;
registeredUsers[currentUser.id] = cleanVal;
SafeStorage.setItem('mirage_registered_users', JSON.stringify(registeredUsers));
SafeStorage.setItem('mirage_user', JSON.stringify(currentUser));
const acc = userAccounts.find(u => u.id === currentUser.id);
if (acc) {
acc.username = cleanVal;
acc.lastUsernameChange = currentUser.lastUsernameChange;
SafeStorage.setItem('mirage_user_accounts', JSON.stringify(userAccounts));
}
syncUserChangesAcrossHub();
updateAuthUI();
renderDashboard();
showModal("Success!", "Your username has been saved successfully!");
}
function openChangeNicknameModal() {
const currentNick = currentUser.nickname || formatUsername(currentUser.username);
showModal("Change Nickname", `
<div class="space-y-4">
<p class="text-xs text-zinc-500 font-medium">Update your public display nickname (Max 32 characters).</p>
<div>
<label class="block text-[11px] font-medium mb-1">New Nickname</label>
<input type="text" id="modal-edit-nickname" maxlength="32" value="${escapeHtml(currentNick)}" placeholder="Nickname Here.." oninput="checkModalNicknameInput(this)" class="w-full px-3.5 py-2.5 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-zinc-500 transition">
<p id="modal-nickname-warn" class="text-rose-500 text-[10px] mt-1 font-medium hidden">Please. Put a nickname</p>
</div>
<div class="flex gap-2 pt-2">
<button type="button" onclick="closeModal()" class="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-xl text-xs transition shadow-sm">Cancel</button>
<button type="button" onclick="confirmChangeNickname()" class="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-xs transition shadow-sm">Confirm</button>
</div>
</div>
`);
checkModalNicknameInput(document.getElementById('modal-edit-nickname'));
}
function checkModalNicknameInput(inputEl) {
const warnEl = document.getElementById('modal-nickname-warn');
if (!inputEl.value.trim()) {
warnEl.classList.remove('hidden');
warnEl.innerText = "Please. Put a nickname";
} else {
warnEl.classList.add('hidden');
}
}
function confirmChangeNickname() {
const inputEl = document.getElementById('modal-edit-nickname');
const warnEl = document.getElementById('modal-nickname-warn');
const modalBox = document.getElementById('modal-box');
checkModalNicknameInput(inputEl);
if (!warnEl.classList.contains('hidden')) {
modalBox.classList.remove('animate-shake');
void modalBox.offsetWidth;
modalBox.classList.add('animate-shake');
return;
}
const cleanNick = inputEl.value.trim();
if (cleanNick.length > 32) {
warnEl.classList.remove('hidden');
warnEl.innerText = "Nickname cannot exceed 32 characters.";
modalBox.classList.remove('animate-shake');
void modalBox.offsetWidth;
modalBox.classList.add('animate-shake');
return;
}
currentUser.nickname = cleanNick;
SafeStorage.setItem('mirage_user', JSON.stringify(currentUser));
const acc = userAccounts.find(u => u.id === currentUser.id);
if (acc) {
acc.nickname = cleanNick;
SafeStorage.setItem('mirage_user_accounts', JSON.stringify(userAccounts));
}
syncUserChangesAcrossHub();
updateAuthUI();
renderDashboard();
showModal("Success!", "Your nickname has been saved successfully!");
}
function openChangePasswordModal() {
showModal("Change Password", `
<div class="space-y-4">
<div class="bg-amber-500/10 border border-amber-500/30 text-amber-500 p-3 rounded-xl text-xs space-y-1">
<p class="font-bold"><i class="fa-solid fa-shield-halved mr-1"></i> Security Notice</p>
<p class="text-zinc-600 dark:text-zinc-300">Keep your account secure! Never share your password with anyone, and choose a strong combination.</p>
</div>
<form onsubmit="handlePasswordChange(event)" class="space-y-3">
<div>
<label class="block text-[11px] font-medium mb-1">Old Password</label>
<input type="password" id="old-password" required placeholder="Old Password" class="w-full px-3.5 py-2.5 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-zinc-500 transition">
</div>
<div>
<label class="block text-[11px] font-medium mb-1">New Password</label>
<input type="password" id="new-password" required placeholder="New Password" class="w-full px-3.5 py-2.5 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-zinc-500 transition">
</div>
<div>
<label class="block text-[11px] font-medium mb-1">Confirm New Password</label>
<input type="password" id="confirm-password" required placeholder="Confirm Password" class="w-full px-3.5 py-2.5 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-zinc-500 transition">
</div>
<div class="flex gap-2 pt-2">
<button type="button" onclick="closeModal()" class="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-xl text-xs transition shadow-sm">Cancel</button>
<button type="submit" class="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-xs transition shadow-sm">Confirm</button>
</div>
</form>
</div>
`);
}
function handlePasswordChange(e) {
e.preventDefault();
const oldPass = document.getElementById('old-password').value;
const newPass = document.getElementById('new-password').value;
const confirmPass = document.getElementById('confirm-password').value;
if (oldPass !== currentUser.password) {
showModal("Error", "The old password you entered is incorrect.");
return;
}
if (newPass !== confirmPass) {
showModal("Error", "New password and confirmation password do not match.");
return;
}
if (newPass.length < 6) {
showModal("Error", "New password must be at least 6 characters long.");
return;
}
currentUser.password = newPass;
SafeStorage.setItem('mirage_user', JSON.stringify(currentUser));
const acc = userAccounts.find(u => u.id === currentUser.id);
if (acc) {
acc.password = newPass;
SafeStorage.setItem('mirage_user_accounts', JSON.stringify(userAccounts));
}
showModal("Success!", "Your password has been changed successfully.");
}
function toggleTokenVisibility() {
const field = document.getElementById('secret-token-field');
const icon = document.getElementById('token-eye-icon');
if (field.type === 'password') {
field.type = 'text';
icon.className = "fa-solid fa-eye-slash";
} else {
field.type = 'password';
icon.className = "fa-solid fa-eye";
}
}
function copySecretToken(token, btn) {
const textArea = document.createElement("textarea");
textArea.value = token;
document.body.appendChild(textArea);
textArea.select();
try {
document.execCommand('copy');
if (btn) {
const original = btn.innerHTML;
btn.innerHTML = '<i class="fa-solid fa-check"></i>';
btn.disabled = true;
setTimeout(() => { btn.innerHTML = original; btn.disabled = false; }, 1500);
} else {
showToast("Login token copied to clipboard");
}
} catch (err) {
showToast("Failed to copy token", "error");
}
document.body.removeChild(textArea);
}
function handleGalleryAvatarUpload(event) {
const file = event.target.files[0];
if (!file) return;
const reader = new FileReader();
reader.onload = function(e) {
const img = new Image();
img.onload = function() {
const canvas = document.createElement('canvas');
const size = 150;
canvas.width = size;
canvas.height = size;
const ctx = canvas.getContext('2d');
ctx.beginPath();
ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2, true);
ctx.closePath();
ctx.clip();
let minDim = Math.min(img.width, img.height);
let sx = (img.width - minDim) / 2;
let sy = (img.height - minDim) / 2;
ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
currentUser.avatar = canvas.toDataURL('image/png');
SafeStorage.setItem('mirage_user', JSON.stringify(currentUser));
const acc = userAccounts.find(u => u.id === currentUser.id);
if (acc) {
acc.avatar = currentUser.avatar;
SafeStorage.setItem('mirage_user_accounts', JSON.stringify(userAccounts));
}
syncUserChangesAcrossHub();
updateAuthUI();
const avatarPreview = document.getElementById('dashboard-avatar-preview');
if (avatarPreview) avatarPreview.src = currentUser.avatar;
};
img.src = e.target.result;
};
reader.readAsDataURL(file);
}
function syncUserChangesAcrossHub() {
const cleanName = formatUsername(currentUser.username);
const cleanNick = currentUser.nickname ? currentUser.nickname : cleanName;
scripts.forEach(s => {
if (s.authorId === currentUser.id) {
s.author = cleanName;
s.authorNickname = cleanNick;
s.authorAvatar = currentUser.avatar;
}
if (s.comments) {
s.comments.forEach(c => {
if (c.authorId === currentUser.id) {
c.author = cleanName;
c.authorNickname = cleanNick;
c.authorAvatar = currentUser.avatar;
}
});
}
});
syncScriptsToServer();
renderScripts();
}
function confirmLogout() {
showModal("Confirm Logout", `
<div class="space-y-4 text-center">
<p class="text-xs text-zinc-500 font-medium">Are you sure you want to sign out from your account?</p>
<div class="flex gap-2">
<button onclick="closeModal()" class="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-xl transition shadow-sm">Cancel</button>
<button onclick="logout()" class="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl transition shadow-sm">Confirm</button>
</div>
</div>
`);
}
function logout() {
currentUser = null;
SafeStorage.removeItem('mirage_user');
SafeStorage.removeItem('mirage_permanent_profile');
updateAuthUI();
renderDashboard();
switchTab('explore');
showModal("Logged Out", "You have successfully signed out.");
}
function showModal(title, bodyHtml) {
document.getElementById('modal-title').innerText = title;
document.getElementById('modal-body').innerHTML = bodyHtml;
const modal = document.getElementById('modal');
const modalBox = document.getElementById('modal-box');
modalBox.classList.remove('animate-shake');
if (modal.classList.contains('hidden')) {
modal.classList.remove('hidden');
requestAnimationFrame(() => requestAnimationFrame(() => modal.classList.add('modal-visible')));
}
}
function closeModal() {
const modal = document.getElementById('modal');
if (modal.classList.contains('hidden')) return;
modal.classList.remove('modal-visible');
setTimeout(() => modal.classList.add('hidden'), 200);
}
document.addEventListener('keydown', (e) => {
if (e.key === 'Escape') {
const modal = document.getElementById('modal');
if (modal && !modal.classList.contains('hidden')) closeModal();
}
});
document.addEventListener('DOMContentLoaded', () => {
const modal = document.getElementById('modal');
if (modal) {
modal.addEventListener('mousedown', (e) => {
if (e.target === modal) closeModal();
});
}
});
function setButtonLoading(btn, isLoading, loadingText) {
if (!btn) return;
if (isLoading) {
btn.dataset.originalHtml = btn.innerHTML;
btn.disabled = true;
btn.classList.add('btn-loading');
btn.innerHTML = `<span class="btn-spinner"></span><span>${loadingText || 'Please wait...'}</span>`;
} else {
btn.disabled = false;
btn.classList.remove('btn-loading');
if (btn.dataset.originalHtml) btn.innerHTML = btn.dataset.originalHtml;
}
}
function showToast(message, type = 'success') {
let container = document.getElementById('toast-container');
if (!container) {
container = document.createElement('div');
container.id = 'toast-container';
document.body.appendChild(container);
}
const icon = type === 'error' ? 'fa-circle-exclamation' : 'fa-circle-check';
const toast = document.createElement('div');
toast.className = `toast toast-${type}`;
toast.innerHTML = `<i class="fa-solid ${icon}"></i><span>${escapeHtml(message)}</span>`;
container.appendChild(toast);
requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add('toast-visible')));
setTimeout(() => {
toast.classList.remove('toast-visible');
setTimeout(() => toast.remove(), 200);
}, 2600);
}
function escapeHtml(text) {
const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
return text.replace(/[&<>"']/g, function(m) { return map[m]; });
}
