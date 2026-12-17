(() => {
    const page = document.getElementById('bbChatPage');
    if (!page || !window.BBChatConfig) return;

    const cfg = window.BBChatConfig;
    const list = document.getElementById('bbConversationList');
    const scroll = document.getElementById('bbChatScroll');
    const messages = document.getElementById('bbChatMessages');
    const welcome = document.getElementById('bbChatWelcome');
    const form = document.getElementById('bbChatForm');
    const input = document.getElementById('bbChatInput');
    const sendButton = document.getElementById('bbChatSend');
    const token = document.querySelector('input[name="__RequestVerificationToken"]')?.value || '';
    let activeConversationId = null;
    let busy = false;

    const request = async (url, options = {}) => {
        const headers = { ...(options.headers || {}) };
        if (options.method && options.method !== 'GET') {
            headers['Content-Type'] = 'application/json';
            headers['RequestVerificationToken'] = token;
        }
        const response = await fetch(url, { credentials: 'same-origin', ...options, headers });
        const contentType = response.headers.get('content-type') || '';
        const data = contentType.includes('application/json') ? await response.json() : null;
        if (!response.ok) throw new Error(data?.message || cfg.strings.error);
        return data;
    };

    const formatDate = value => {
        try {
            return new Intl.DateTimeFormat(document.documentElement.lang || 'en', { month: 'short', day: 'numeric' }).format(new Date(value));
        } catch { return ''; }
    };

    const scrollBottom = () => { scroll.scrollTop = scroll.scrollHeight; };

    const showConversation = hasMessages => {
        welcome.hidden = hasMessages;
        messages.hidden = !hasMessages;
        if (hasMessages) scrollBottom();
    };

    const addMessage = (role, content, options = {}) => {
        const row = document.createElement('div');
        row.className = `bb-chat-message ${role}`;
        const avatar = document.createElement('div');
        avatar.className = 'bb-chat-avatar';
        avatar.innerHTML = role === 'user' ? '<i class="bi bi-person-fill"></i>' : '<i class="bi bi-stars"></i>';
        const bubble = document.createElement('div');
        bubble.className = 'bb-chat-bubble';
        if (options.pending) bubble.classList.add('pending');
        if (options.error) bubble.classList.add('error');
        bubble.textContent = content;
        if (role === 'user') row.append(bubble, avatar);
        else row.append(avatar, bubble);
        messages.appendChild(row);
        showConversation(true);
        scrollBottom();
        return { row, bubble };
    };

    const loadConversations = async () => {
        try {
            const items = await request(cfg.conversationsUrl);
            list.replaceChildren();
            if (!items.length) {
                const empty = document.createElement('div');
                empty.className = 'bb-history-loading';
                empty.textContent = cfg.strings.noHistory;
                list.appendChild(empty);
                return;
            }
            items.forEach(item => {
                const row = document.createElement('div');
                row.className = `bb-history-item${item.id === activeConversationId ? ' active' : ''}`;
                const open = document.createElement('button');
                open.type = 'button';
                open.className = 'bb-history-open';
                open.innerHTML = '<i class="bi bi-chat-left-text"></i>';
                const title = document.createElement('span');
                title.textContent = item.title || cfg.strings.newChat;
                open.appendChild(title);
                open.addEventListener('click', () => openConversation(item.id));

                const remove = document.createElement('button');
                remove.type = 'button';
                remove.className = 'bb-history-delete';
                remove.title = cfg.strings.delete;
                remove.setAttribute('aria-label', cfg.strings.delete);
                remove.innerHTML = '<i class="bi bi-trash3"></i>';
                remove.addEventListener('click', async event => {
                    event.stopPropagation();
                    if (!window.confirm(cfg.strings.confirmDelete)) return;
                    try {
                        await request(cfg.deleteUrl.replace(/\/0$/, `/${item.id}`), { method: 'POST', body: '{}' });
                        if (activeConversationId === item.id) newChat();
                        await loadConversations();
                    } catch (error) { window.alert(error.message); }
                });
                row.append(open, remove);
                list.appendChild(row);
            });
        } catch (error) {
            list.textContent = error.message;
        }
    };

    const newChat = () => {
        activeConversationId = null;
        messages.replaceChildren();
        showConversation(false);
        page.classList.remove('history-open');
        loadConversations();
        input.focus();
    };

    const openConversation = async id => {
        try {
            const data = await request(cfg.historyUrl.replace(/\/0$/, `/${id}`));
            activeConversationId = data.id;
            messages.replaceChildren();
            data.messages.forEach(message => addMessage(message.role === 'user' ? 'user' : 'assistant', message.content));
            showConversation(data.messages.length > 0);
            page.classList.remove('history-open');
            await loadConversations();
        } catch (error) { window.alert(error.message); }
    };

    const createConversation = async () => {
        const data = await request(cfg.newConversationUrl, { method: 'POST', body: '{}' });
        activeConversationId = data.id;
        await loadConversations();
        return data.id;
    };

    const sendMessage = async text => {
        const message = (text ?? input.value).trim();
        if (!message || busy) return;
        busy = true;
        sendButton.disabled = true;
        input.disabled = true;
        if (!activeConversationId) {
            try { await createConversation(); }
            catch (error) {
                addMessage('assistant', error.message, { error: true });
                busy = false; sendButton.disabled = false; input.disabled = false; input.focus(); return;
            }
        }
        input.value = '';
        input.style.height = 'auto';
        addMessage('user', message);
        const pending = addMessage('assistant', cfg.strings.sending, { pending: true });
        try {
            const data = await request(cfg.sendUrl, {
                method: 'POST',
                body: JSON.stringify({ conversationId: activeConversationId, message })
            });
            pending.bubble.textContent = data.answer;
            pending.bubble.classList.remove('pending');
            await loadConversations();
        } catch (error) {
            pending.bubble.textContent = error.message || cfg.strings.error;
            pending.bubble.classList.remove('pending');
            pending.bubble.classList.add('error');
        } finally {
            busy = false;
            sendButton.disabled = false;
            input.disabled = false;
            input.focus();
            scrollBottom();
        }
    };

    form.addEventListener('submit', event => { event.preventDefault(); sendMessage(); });
    input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = `${Math.min(input.scrollHeight, 170)}px`; });
    input.addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage(); }
    });
    document.getElementById('bbNewChat')?.addEventListener('click', newChat);
    document.getElementById('bbMobileNew')?.addEventListener('click', newChat);
    document.getElementById('bbHistoryToggle')?.addEventListener('click', () => page.classList.toggle('history-open'));
    page.addEventListener('click', event => {
        if (event.target === page && page.classList.contains('history-open')) page.classList.remove('history-open');
    });
    document.querySelectorAll('[data-prompt]').forEach(button => button.addEventListener('click', () => sendMessage(button.dataset.prompt)));
    showConversation(false);
    loadConversations();
})();
