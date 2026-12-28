// frontend/src/auth/authScreen.js
//
// The Log In / Create Account screen, shown BEFORE the game (boot screen, title, everything) starts.
// It is a normal HTML form laid over the page instead of something drawn on the canvas, so the browser's own text fields work:
// paste, password managers, mobile keyboards, accessibility.
//
//   const result = await AuthScreen.show();   // { mode: 'online', user } | { mode: 'offline' }
//
// Set ALLOW_OFFLINE_PLAY to false to make an account compulsory (testers then cannot skip it).
import { AuthService } from './authService.js';
import { drawSmoke } from '../ui/particles/smoke.js';

const ALLOW_OFFLINE_PLAY = true;

const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/;   // keep in step with backend/src/util/validate.js

// The title screen's look (ui/titleStage.js): no card, but a column down the left on a shade that fades into the painting, so the heroes and the
// painted name stay in view. Sizes are in em of a base that follows the window's height, as the game's canvas does. On a narrow window the column
// goes to the middle, over a darker painting.
const CSS = `
#sbauth { position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: flex-start; padding: 16px 16px 16px 5.4vw; overflow: auto;
  font-family: 'Barlow', system-ui, sans-serif; font-size: clamp(15px, 1.95vh, 24px); color: #e2dac8; background: #040508 url('./assets/screens/title_bg.webp')   /* the same picture as the title screen */ center / cover no-repeat;
  transition: opacity .35s ease; animation: sbauth-in .7s ease-out; }
@keyframes sbauth-in { from { opacity: 0; } }
#sbauth::before { content: ''; position: fixed; inset: 0; background: linear-gradient(90deg, rgba(4,5,8,.94) 0%, rgba(4,5,8,.78) 24%, rgba(4,5,8,0) 52%); pointer-events: none; z-index: 1; }   /* over the smoke, under the words */
#sbauth.sbauth-leaving { opacity: 0; pointer-events: none; }
.sbauth-smoke { position: fixed; inset: 0; width: 100%; height: 100%; object-fit: cover; pointer-events: none; mix-blend-mode: screen; }
#sbauth * { box-sizing: border-box; }
.sbauth-card { position: relative; z-index: 2; width: min(100%, 23em); margin: auto 0; }
.sbauth-title { margin: 0; font-family: 'Cormorant Garamond', Georgia, serif; font-size: 3.3em; line-height: 1.05; white-space: nowrap; font-weight: 600; color: #e2dac8; text-shadow: 0 2px 16px rgba(0,0,0,.95); }
.sbauth-rule { height: 1.5px; margin: .9em 0 .8em; border: 0; background: linear-gradient(90deg, rgba(194,161,79,.75), rgba(194,161,79,0)); }
.sbauth-sub { margin: 0 0 1.6em; font-size: 1.1em; color: #a39d92; }
.sbauth-tabs { display: flex; gap: 1.6em; margin-bottom: 1.5em; }
.sbauth-tab { position: relative; padding: 0 0 .45em; font: 600 1.05em 'Barlow', system-ui, sans-serif; letter-spacing: .12em; text-transform: uppercase; color: #948f86; background: none; border: 0; cursor: pointer; transition: color .15s; }
.sbauth-tab::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 2px; background: #d4b35c; box-shadow: 0 0 12px rgba(212,179,92,.6); transform: scaleX(0); transform-origin: left; transition: transform .2s ease; }
.sbauth-tab[aria-selected="true"] { color: #e2dac8; }
.sbauth-tab[aria-selected="true"]::after { transform: none; }
.sbauth-tab:hover, .sbauth-tab:focus-visible { color: #d4b35c; outline: none; }
.sbauth-field { display: block; margin-bottom: 1.15em; }
.sbauth-field[hidden] { display: none; }
.sbauth-label { display: block; margin-bottom: .3em; font-size: .9em; font-weight: 500; color: #a39d92; }
.sbauth-input { width: 100%; padding: .5em .6em; font: inherit; font-size: 1.2em; color: #e2dac8; background: linear-gradient(90deg, rgba(255,246,225,.07), rgba(255,246,225,.02)); border: 0; border-bottom: 1.5px solid rgba(226,218,200,.28); border-radius: 4px 4px 0 0; outline: none; transition: border-color .15s, box-shadow .15s, background .15s; }
.sbauth-input:focus { border-bottom-color: #d4b35c; background: linear-gradient(90deg, rgba(201,166,79,.18), rgba(201,166,79,.03)); box-shadow: 0 6px 14px -8px rgba(212,179,92,.7); }
.sbauth-show { display: inline-flex; align-items: center; gap: .5em; margin: 0 0 .6em; font-size: .95em; color: #a39d92; cursor: pointer; user-select: none; }
.sbauth-show input { width: 1.05em; height: 1.05em; accent-color: #c2a14f; }
.sbauth-error { min-height: 1.4em; margin: 0 0 .7em; color: #e57373; }
.sbauth-info { margin: 0 0 .6em; font-size: .95em; color: #a39d92; }
.sbauth-info:empty { margin: 0; }
.sbauth-submit { width: 100%; padding: .75em; font: 600 1.15em 'Barlow', system-ui, sans-serif; letter-spacing: .14em; color: #e2dac8; background: linear-gradient(180deg, rgba(74,62,32,.92), rgba(38,32,18,.92));
  border: 1px solid rgba(194,161,79,.6); border-radius: 5px; cursor: pointer; transition: color .15s, background .15s, box-shadow .15s; }
.sbauth-submit:hover:not(:disabled), .sbauth-submit:focus-visible { background: linear-gradient(180deg, rgba(104,86,42,.95), rgba(56,46,24,.95)); color: #e8c566; box-shadow: 0 0 18px rgba(212,179,92,.25); outline: none; }
.sbauth-submit:disabled { opacity: .55; cursor: default; }
.sbauth-offline { display: block; margin-top: 1.1em; padding: .3em 0; font: inherit; color: #b8b1a3; background: none; border: 0; cursor: pointer; transition: color .15s; }
.sbauth-offline:hover, .sbauth-offline:focus-visible { color: #d4b35c; outline: none; }
.sbauth-server { margin-top: .5em; min-height: 1.3em; font-size: .85em; color: #7d776b; }
@media (max-width: 900px), (max-aspect-ratio: 1/1) {
  #sbauth { justify-content: center; padding: 16px; }
  #sbauth::before { background: rgba(4,5,8,.78); }
}
`;

const el = (tag, props = {}, children = []) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (key === 'class') node.className = value;
        else if (key === 'text') node.textContent = value;
        else if (key in node) node[key] = value;
        else node.setAttribute(key, value);
    }
    for (const child of [].concat(children)) if (child) node.append(child);
    return node;
};

/**
 * Wisps of smoke drifting over the picture behind the form (the same ones as on the title screen, ui/particles/smoke.js). The canvas is half the
 * size it is shown at, because smoke is soft anyway, and it is drawn about thirty times a second. It stops by itself when the screen is gone.
 */
function startSmoke(root) {
    const canvas = el('canvas', { class: 'sbauth-smoke', width: 960, height: 540 });
    canvas.setAttribute('aria-hidden', 'true');
    root.prepend(canvas);
    const ctx = canvas.getContext('2d');
    let last = 0;
    const frame = (time) => {
        if (!root.isConnected) return;
        if (time - last >= 33) {
            last = time;
            ctx.clearRect(0, 0, 960, 540);
            drawSmoke(ctx, Date.now() / 1000, 960, 540);
        }
        requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
}

export const AuthScreen = {
    /**
     * For a player who is already logged in from an earlier visit: a small "Welcome back" column. It also gives the browser the click it needs
     * before it lets the game play sound. Resolves 'continue' or 'switch' (the caller then logs out and shows the full screen).
     */
    welcomeBack(user) {
        return new Promise((resolve) => {
            const style = el('style', { text: CSS });
            const go = el('button', { class: 'sbauth-submit', type: 'button', text: 'CONTINUE' });
            const switchAccount = el('button', { class: 'sbauth-offline', type: 'button', text: 'Not you? Log in as someone else' });
            const who = el('strong', { text: user.username });
            const root = el('div', { id: 'sbauth' }, [
                el('div', { class: 'sbauth-card' }, [
                    el('h1', { class: 'sbauth-title', text: 'Welcome back' }),
                    el('hr', { class: 'sbauth-rule' }),
                    el('p', { class: 'sbauth-sub' }, ['Signed in as ', who]),
                    go,
                    switchAccount
                ])
            ]);
            const finish = (choice) => {
                root.classList.add('sbauth-leaving');
                setTimeout(() => { root.remove(); style.remove(); }, 400);
                resolve(choice);
            };
            go.addEventListener('click', () => finish('continue'));
            switchAccount.addEventListener('click', () => finish('switch'));
            document.head.append(style);
            document.body.append(root);
            startSmoke(root);
            go.focus();
        });
    },

    /** Shows the screen and resolves when the player has logged in, created an account, or chosen to play offline. */
    show() {
        return new Promise((resolve) => {
            let mode = 'login';
            let busy = false;
            let inviteRequired = false;
            let serverState = 'checking';   // 'checking' | 'ready' | 'down'

            const style = el('style', { text: CSS });

            // ---- fields ----
            const username = el('input', { class: 'sbauth-input', type: 'text', name: 'username', id: 'sbauth-username', autocomplete: 'username', maxLength: 20, spellcheck: false, autocapitalize: 'none' });
            const password = el('input', { class: 'sbauth-input', type: 'password', name: 'password', id: 'sbauth-password', autocomplete: 'current-password', maxLength: 72 });
            const confirm = el('input', { class: 'sbauth-input', type: 'password', name: 'confirm', id: 'sbauth-confirm', autocomplete: 'new-password', maxLength: 72 });
            const invite = el('input', { class: 'sbauth-input', type: 'text', name: 'invite', id: 'sbauth-invite', autocomplete: 'off', maxLength: 64, spellcheck: false });
            const show = el('input', { type: 'checkbox', id: 'sbauth-show' });

            const field = (labelText, input) => el('label', { class: 'sbauth-field', htmlFor: input.id }, [el('span', { class: 'sbauth-label', text: labelText }), input]);
            const confirmField = field('Repeat password', confirm);
            const inviteField = field('Invite code', invite);
            confirmField.hidden = true;
            inviteField.hidden = true;

            const error = el('p', { class: 'sbauth-error', role: 'alert' });
            const info = el('p', { class: 'sbauth-info', 'aria-live': 'polite' });
            const submit = el('button', { class: 'sbauth-submit', type: 'submit', text: 'LOG IN' });
            const serverNote = el('div', { class: 'sbauth-server' });

            const tabLogin = el('button', { class: 'sbauth-tab', type: 'button', role: 'tab', text: 'Log In' });
            const tabRegister = el('button', { class: 'sbauth-tab', type: 'button', role: 'tab', text: 'Create Account' });

            const form = el('form', { noValidate: true }, [
                field('Username', username),
                field('Password', password),
                confirmField,
                inviteField,
                el('label', { class: 'sbauth-show' }, [show, el('span', { text: 'Show password' })]),
                error, info, submit
            ]);

            const offlineButton = ALLOW_OFFLINE_PLAY
                ? el('button', { class: 'sbauth-offline', type: 'button', text: 'Play offline (saves stay on this device)  \u203a' })
                : null;

            const root = el('div', { id: 'sbauth' }, [
                el('div', { class: 'sbauth-card' }, [
                    el('h1', { class: 'sbauth-title', text: 'Welcome' }),
                    el('hr', { class: 'sbauth-rule' }),
                    el('p', { class: 'sbauth-sub', text: 'Sign in to keep your journey safe.' }),
                    el('div', { class: 'sbauth-tabs', role: 'tablist' }, [tabLogin, tabRegister]),
                    form,
                    offlineButton,
                    serverNote
                ])
            ]);

            // ---- behaviour ----
            const setError = (text) => { error.textContent = text || ''; };

            const render = () => {
                const registering = mode === 'register';
                tabLogin.setAttribute('aria-selected', String(!registering));
                tabRegister.setAttribute('aria-selected', String(registering));
                confirmField.hidden = !registering;
                inviteField.hidden = !(registering && inviteRequired);
                password.autocomplete = registering ? 'new-password' : 'current-password';
                submit.textContent = busy ? (registering ? 'CREATING…' : 'LOGGING IN…') : (registering ? 'CREATE ACCOUNT' : 'LOG IN');
                submit.disabled = busy;
                for (const input of [username, password, confirm, invite]) input.disabled = busy;
                serverNote.textContent = serverState === 'checking' ? 'Contacting the server…'
                    : serverState === 'down' ? 'The server can not be reached right now.'
                    : '';
            };

            const setMode = (next) => {
                if (busy || next === mode) return;
                mode = next;
                setError('');
                info.textContent = '';
                render();
                (username.value ? password : username).focus();
            };

            show.addEventListener('change', () => { password.type = confirm.type = show.checked ? 'text' : 'password'; });
            tabLogin.addEventListener('click', () => setMode('login'));
            tabRegister.addEventListener('click', () => setMode('register'));

            const finish = (result) => {
                root.classList.add('sbauth-leaving');
                setTimeout(() => { root.remove(); style.remove(); }, 400);
                resolve(result);
            };

            offlineButton?.addEventListener('click', () => finish({ mode: 'offline' }));

            form.addEventListener('submit', async (event) => {
                event.preventDefault();
                if (busy) return;
                setError('');

                const name = username.value.trim();
                const pass = password.value;
                if (!name || !pass) return setError(mode === 'login' ? 'Enter your username and password.' : 'Choose a username and a password.');
                if (mode === 'register') {
                    if (!USERNAME_RE.test(name)) return setError('Usernames are 3-20 characters: letters, numbers and underscores.');
                    if (pass.length < 8) return setError('Passwords need at least 8 characters.');
                    if (pass !== confirm.value) return setError('The two passwords do not match.');
                    if (inviteRequired && !invite.value.trim()) return setError('Enter the invite code you were given.');
                }

                busy = true;
                render();
                // A sleeping free server needs a while: say so instead of looking frozen
                const waking = setTimeout(() => { info.textContent = 'The server is waking up. This can take up to a minute…'; }, 4000);

                try {
                    const user = mode === 'register'
                        ? await AuthService.register({ username: name, password: pass, inviteCode: invite.value.trim() })
                        : await AuthService.login({ username: name, password: pass });
                    clearTimeout(waking);
                    finish({ mode: 'online', user });
                } catch (e) {
                    clearTimeout(waking);
                    busy = false;
                    info.textContent = '';
                    setError(e.message || 'Something went wrong. Please try again.');
                    render();
                    password.focus();
                    password.select();
                }
            });

            document.head.append(style);
            document.body.append(root);
            startSmoke(root);
            render();
            username.focus();

            // Wake the server and learn whether an invite code is needed, while the player types
            AuthService.health().then(
                (health) => { serverState = 'ready'; inviteRequired = !!health.inviteRequired; render(); },
                () => { serverState = 'down'; render(); }
            );
        });
    }
};
