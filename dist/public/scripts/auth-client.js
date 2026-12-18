/**
 * Neo Pulse Hub - Client-side Auth Helper
 * Dashboard/Logout are rendered ONLY for a verified signed-in user.
 * Any other state (loading, logged out, API error, unexpected payload)
 * shows just the Login link — never Dashboard/Logout.
 */

const AuthClient = {
    user: null,
    loading: true,

    // A payload only counts as a user when it carries a real identity.
    // Handles {id|email|name}, {user:{...}} and tRPC wrappers; {user:null},
    // {}, null and HTML-fallback responses all mean "logged out".
    extractUser(payload) {
        let data = payload;
        if (Array.isArray(data)) data = data[0]?.result?.data;
        else if (data && typeof data === 'object' && 'result' in data) data = data.result?.data;
        if (data && typeof data === 'object' && 'user' in data) data = data.user;
        if (!data || typeof data !== 'object') return null;
        if (!data.id && !data.email && !data.name) return null;
        return data;
    },

    async checkAuth() {
        this.user = null;
        this.updateUI(); // logged-out UI immediately; no Dashboard flash
        try {
            const response = await fetch('/api/trpc/auth.me?batch=1&input=%7B%7D', {
                headers: { Accept: 'application/json' },
            });
            const contentType = response.headers.get('content-type') || '';
            if (response.ok && contentType.includes('application/json')) {
                this.user = this.extractUser(await response.json().catch(() => null));
            }
        } catch (error) {
            this.user = null;
        } finally {
            this.loading = false;
            this.updateUI();
        }
        return this.user;
    },

    getLoginUrl() {
        const cfg = window.NEO_CONFIG || {};
        if (cfg.loginUrl) return cfg.loginUrl;
        const appId = cfg.appId || 'neo-pulse-hub';
        const redirectUri = `${window.location.origin}/api/oauth/callback`;
        const state = btoa(redirectUri);
        return `https://manus.im/app-auth?appId=${appId}&redirectUri=${encodeURIComponent(redirectUri)}&state=${state}&type=signIn`;
    },

    updateUI() {
        const authContainer = document.getElementById('auth-nav-item');
        if (!authContainer) return;
        const lang = (() => { try { return localStorage.getItem('nph_lang') || 'ar'; } catch (_) { return 'ar'; } })();

        if (this.user) {
            const name = String(this.user.name || this.user.email || 'User')
                .replace(/[&<>'"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
            authContainer.innerHTML = `
                <div class="user-dropdown">
                    <button class="nav-cart" style="background:rgba(16,185,129,0.1);border-color:rgba(16,185,129,0.2)">
                        👤 ${name}
                    </button>
                    <div class="dropdown-content">
                        <a href="/dashboard">${lang === 'en' ? 'Dashboard' : 'لوحة التحكم'}</a>
                        <a href="#" onclick="AuthClient.logout(event)">${lang === 'en' ? 'Logout' : 'تسجيل الخروج'}</a>
                    </div>
                </div>
            `;
        } else {
            // Logged out / unknown: Login only. No Dashboard, no Logout.
            authContainer.innerHTML = `
                <a href="${this.getLoginUrl()}" class="nav-cart">
                    🔐 ${lang === 'en' ? 'Login' : 'تسجيل الدخول'}
                </a>
            `;
        }
    },

    async logout(e) {
        if (e) e.preventDefault();
        try {
            await fetch('/api/trpc/auth.logout', { method: 'POST' });
        } catch (_) { /* clear local state regardless */ }
        this.user = null;
        this.updateUI();
        window.location.reload();
    }
};

window.AuthClient = AuthClient;
window.addEventListener('DOMContentLoaded', () => {
    AuthClient.checkAuth();
});
