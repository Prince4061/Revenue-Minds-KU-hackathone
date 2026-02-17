/* ============================================
   Revenue Minds — Live Dashboard Logic
   Fetches Google Sheets data and renders charts
   Auto refreshes every 30 seconds
   ============================================ */

const SHEET_ID = '1kdK-CLl5gZa0iUtTprHstVuSVtm_ncGbb454bkyM0wk';
const SHEET_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv`;
const REFRESH_INTERVAL = 30_000; // 30 seconds

let allData = [];
let refreshTimer = null;

// ============ Init ============
document.addEventListener('DOMContentLoaded', () => {
    fetchData();
    startAutoRefresh();

    document.getElementById('refreshBtn').addEventListener('click', () => {
        const btn = document.getElementById('refreshBtn');
        btn.classList.add('spinning');
        fetchData().finally(() => setTimeout(() => btn.classList.remove('spinning'), 800));
    });

    document.getElementById('searchInput').addEventListener('input', renderTable);
    document.getElementById('categoryFilter').addEventListener('change', renderTable);
});

// ============ Auto Refresh ============
function startAutoRefresh() {
    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = setInterval(fetchData, REFRESH_INTERVAL);
}

// ============ Fetch Data ============
async function fetchData() {
    try {
        const response = await fetch(SHEET_URL + '&_t=' + Date.now());
        const csvText = await response.text();
        const parsed = parseCSV(csvText);

        if (parsed.length > 0) {
            allData = parsed;
            updateDashboard();
            updateStatus(true);
        }
    } catch (error) {
        console.error('Error fetching data:', error);
        updateStatus(false);
    }
}

// ============ CSV Parser ============
function parseCSV(csv) {
    const lines = csv.split('\n');
    const headers = parseCSVLine(lines[0]);
    const data = [];

    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const values = parseCSVLine(line);
        if (values.length < 7) continue;

        data.push({
            date: values[0] || '',
            product: values[1] || '',
            category: (values[2] || '').toLowerCase().trim(),
            quantity: parseInt(values[3]) || 0,
            price: parseFloat(values[4]) || 0,
            total: parseFloat(values[5]) || 0,
            customer: values[6] || '',
            mobile: values[7] || '',
            dob: values[8] || ''
        });
    }

    return data;
}

function parseCSVLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
            if (inQuotes && line[i + 1] === '"') {
                current += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (char === ',' && !inQuotes) {
            result.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }
    result.push(current.trim());
    return result;
}

// ============ Update Status ============
function updateStatus(success) {
    const indicator = document.getElementById('liveIndicator');
    const updated = document.getElementById('lastUpdated');

    if (success) {
        indicator.classList.remove('error');
        const now = new Date();
        const time = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        updated.querySelector('span').textContent = `Updated ${time}`;
    } else {
        indicator.classList.add('error');
        updated.querySelector('span').textContent = 'Connection error';
    }
}

// ============ Update Dashboard ============
function updateDashboard() {
    updateKPIs();
    renderDonutChart();
    renderBarChart();
    renderTopProducts();
    renderTable();
}

// ============ KPIs ============
function updateKPIs() {
    const totalRevenue = allData.reduce((sum, d) => sum + d.total, 0);
    const totalOrders = allData.length;
    const totalUnits = allData.reduce((sum, d) => sum + d.quantity, 0);
    const uniqueCustomers = new Set(allData.map(d => d.customer.toLowerCase().trim())).size;

    animateValue('totalRevenue', formatCurrency(totalRevenue));
    animateValue('totalOrders', totalOrders.toLocaleString('en-IN'));
    animateValue('totalUnits', totalUnits.toLocaleString('en-IN'));
    animateValue('totalCustomers', uniqueCustomers.toLocaleString('en-IN'));

    // Sub labels
    document.getElementById('revenueSub').textContent = `From ${totalOrders} transactions`;
    document.getElementById('ordersSub').textContent = `${allData.filter(d => d.category === 'phones').length} phones sold`;
    document.getElementById('unitsSub').textContent = `Across ${new Set(allData.map(d => d.product)).size} products`;
    document.getElementById('customersSub').textContent = `Unique buyers`;
}

function animateValue(id, newValue) {
    const el = document.getElementById(id);
    if (el.textContent !== newValue) {
        el.textContent = newValue;
        el.classList.add('updated');
        setTimeout(() => el.classList.remove('updated'), 600);
    }
}

function formatCurrency(amount) {
    if (amount >= 10000000) return '₹' + (amount / 10000000).toFixed(2) + ' Cr';
    if (amount >= 100000) return '₹' + (amount / 100000).toFixed(2) + ' L';
    if (amount >= 1000) return '₹' + (amount / 1000).toFixed(1) + 'K';
    return '₹' + amount.toLocaleString('en-IN');
}

function formatCurrencyFull(amount) {
    return '₹' + amount.toLocaleString('en-IN');
}

// ============ Donut Chart (SVG) ============
function renderDonutChart() {
    const container = document.getElementById('donutChart');
    const legendContainer = document.getElementById('donutLegend');

    const categoryMap = {};
    allData.forEach(d => {
        if (!categoryMap[d.category]) categoryMap[d.category] = 0;
        categoryMap[d.category] += d.total;
    });

    const categories = Object.entries(categoryMap).sort((a, b) => b[1] - a[1]);
    const total = categories.reduce((sum, [, v]) => sum + v, 0);

    const colors = {
        phones: '#6366f1',
        accessories: '#a855f7',
        service: '#22d3ee'
    };

    const defaultColors = ['#6366f1', '#a855f7', '#22d3ee', '#34d399', '#f59e0b', '#f43f5e'];

    const size = 160;
    const cx = size / 2, cy = size / 2;
    const radius = 55;
    const innerRadius = 35;

    let paths = '';
    let startAngle = -90;

    categories.forEach(([cat, value], i) => {
        const percentage = value / total;
        const angle = percentage * 360;
        const endAngle = startAngle + angle;
        const color = colors[cat] || defaultColors[i % defaultColors.length];

        const startRad = (startAngle * Math.PI) / 180;
        const endRad = (endAngle * Math.PI) / 180;

        const x1Out = cx + radius * Math.cos(startRad);
        const y1Out = cy + radius * Math.sin(startRad);
        const x2Out = cx + radius * Math.cos(endRad);
        const y2Out = cy + radius * Math.sin(endRad);

        const x1In = cx + innerRadius * Math.cos(endRad);
        const y1In = cy + innerRadius * Math.sin(endRad);
        const x2In = cx + innerRadius * Math.cos(startRad);
        const y2In = cy + innerRadius * Math.sin(startRad);

        const largeArc = angle > 180 ? 1 : 0;

        const d = [
            `M ${x1Out} ${y1Out}`,
            `A ${radius} ${radius} 0 ${largeArc} 1 ${x2Out} ${y2Out}`,
            `L ${x1In} ${y1In}`,
            `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${x2In} ${y2In}`,
            'Z'
        ].join(' ');

        paths += `<path d="${d}" fill="${color}" opacity="0.85" style="transition:all 0.3s">
            <title>${cat}: ${formatCurrencyFull(value)} (${(percentage * 100).toFixed(1)}%)</title>
        </path>`;

        startAngle = endAngle;
    });

    container.innerHTML = `
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
            ${paths}
            <text x="${cx}" y="${cy - 6}" text-anchor="middle" fill="#f0f0ff" font-size="14" font-weight="800" font-family="Inter">
                ${formatCurrency(total)}
            </text>
            <text x="${cx}" y="${cy + 10}" text-anchor="middle" fill="#5a5a7a" font-size="8" font-weight="600" font-family="Inter">
                TOTAL
            </text>
        </svg>
    `;

    // Legend
    legendContainer.innerHTML = categories.map(([cat, value], i) => {
        const color = colors[cat] || defaultColors[i % defaultColors.length];
        const pct = ((value / total) * 100).toFixed(1);
        const emoji = cat === 'phones' ? '📱' : cat === 'accessories' ? '🎧' : '🔧';
        return `
            <div class="legend-item">
                <div class="legend-left">
                    <div class="legend-dot" style="background:${color}"></div>
                    <span class="legend-name">${emoji} ${cat}</span>
                </div>
                <span class="legend-value">${pct}%</span>
            </div>
        `;
    }).join('');
}

// ============ Bar Chart ============
function renderBarChart() {
    const container = document.getElementById('barChart');

    const dailyMap = {};
    allData.forEach(d => {
        if (!dailyMap[d.date]) dailyMap[d.date] = 0;
        dailyMap[d.date] += d.total;
    });

    const entries = Object.entries(dailyMap).sort((a, b) => {
        return new Date(a[0]) - new Date(b[0]);
    });

    if (entries.length === 0) {
        container.innerHTML = '<div class="no-data"><p>No data available</p></div>';
        return;
    }

    const maxVal = Math.max(...entries.map(([, v]) => v));

    container.innerHTML = entries.map(([date, value]) => {
        const heightPct = Math.max((value / maxVal) * 100, 2);
        const shortDate = formatShortDate(date);
        return `
            <div class="bar-group">
                <div class="bar-wrapper">
                    <div class="bar" style="height:${heightPct}%" data-value="${formatCurrency(value)}"></div>
                </div>
                <span class="bar-label">${shortDate}</span>
            </div>
        `;
    }).join('');
}

function formatShortDate(dateStr) {
    try {
        const parts = dateStr.split('/');
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return months[parseInt(parts[0]) - 1] + ' ' + parseInt(parts[1]);
    } catch {
        return dateStr;
    }
}

// ============ Top Products ============
function renderTopProducts() {
    const container = document.getElementById('topProducts');

    const productMap = {};
    allData.forEach(d => {
        if (!productMap[d.product]) {
            productMap[d.product] = { total: 0, category: d.category };
        }
        productMap[d.product].total += d.total;
    });

    const sorted = Object.entries(productMap)
        .sort((a, b) => b[1].total - a[1].total)
        .slice(0, 5);

    container.innerHTML = sorted.map(([name, data], i) => {
        const rankClass = i < 3 ? `rank-${i + 1}` : 'rank-other';
        return `
            <div class="product-item">
                <div class="product-rank ${rankClass}">${i + 1}</div>
                <div class="product-info">
                    <div class="product-name" title="${name}">${name}</div>
                    <div class="product-category">${data.category}</div>
                </div>
                <div class="product-amount">${formatCurrency(data.total)}</div>
            </div>
        `;
    }).join('');
}

// ============ Table ============
function renderTable() {
    const tbody = document.getElementById('tableBody');
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const categoryFilter = document.getElementById('categoryFilter').value;

    let filtered = [...allData];

    if (categoryFilter !== 'all') {
        filtered = filtered.filter(d => d.category === categoryFilter);
    }

    if (searchTerm) {
        filtered = filtered.filter(d =>
            d.product.toLowerCase().includes(searchTerm) ||
            d.customer.toLowerCase().includes(searchTerm) ||
            d.category.toLowerCase().includes(searchTerm) ||
            d.date.includes(searchTerm)
        );
    }

    // Sort by date descending
    filtered.sort((a, b) => {
        const da = parseDate(a.date);
        const db = parseDate(b.date);
        return db - da;
    });

    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" style="text-align:center;padding:40px 20px;color:var(--text-muted);">
                    No matching transactions found
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = filtered.map((d, i) => {
        const emoji = d.category === 'phones' ? '📱' : d.category === 'accessories' ? '🎧' : '🔧';
        return `
            <tr style="animation-delay:${i * 0.03}s">
                <td>${d.date}</td>
                <td class="td-customer">${d.product}</td>
                <td><span class="category-badge ${d.category}">${emoji} ${d.category}</span></td>
                <td>${d.quantity}</td>
                <td>${formatCurrencyFull(d.price)}</td>
                <td class="td-amount">${formatCurrencyFull(d.total)}</td>
                <td class="td-customer">${d.customer}</td>
                <td>${d.mobile}</td>
            </tr>
        `;
    }).join('');
}

function parseDate(dateStr) {
    try {
        const parts = dateStr.split('/');
        return new Date(parts[2], parts[0] - 1, parts[1]);
    } catch {
        return new Date(0);
    }
}

/* ============================================
   Chatbot Widget Logic
   Two bots: Vyapar Buddy & Sahyogi
   Both connect to n8n via webhook
   ============================================ */

// ======== CONFIGURATION — REPLACE THESE WITH YOUR N8N WEBHOOK URLs ========
const VYAPAR_WEBHOOK_URL = 'https://n8n.srv901362.hstgr.cloud/webhook/vyparbuddy';
const SAAYAK_WEBHOOK_URL = 'https://n8n.srv901362.hstgr.cloud/webhook/sahyogi';
// ==========================================================================

class ChatBot {
    constructor(config) {
        this.name = config.name;
        this.emoji = config.emoji;
        this.webhookUrl = config.webhookUrl;
        this.sessionId = this.generateSessionId();

        // DOM Elements
        this.launcher = document.getElementById(config.launcherId);
        this.window = document.getElementById(config.windowId);
        this.closeBtn = document.getElementById(config.closeId);
        this.messagesEl = document.getElementById(config.messagesId);
        this.inputEl = document.getElementById(config.inputId);
        this.sendBtn = document.getElementById(config.sendId);

        this.isOpen = false;
        this.isWaiting = false;

        this.bindEvents();
    }

    generateSessionId() {
        return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    bindEvents() {
        this.launcher.addEventListener('click', () => this.toggle());
        this.closeBtn.addEventListener('click', () => this.close());

        this.sendBtn.addEventListener('click', () => this.handleSend());
        this.inputEl.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.handleSend();
            }
        });
    }

    toggle() {
        this.isOpen ? this.close() : this.open();
    }

    open() {
        this.isOpen = true;
        this.window.classList.add('open');
        this.launcher.style.transform = 'scale(0.9)';
        this.launcher.style.opacity = '0.7';
        setTimeout(() => this.inputEl.focus(), 350);
        this.scrollToBottom();
    }

    close() {
        this.isOpen = false;
        this.window.classList.remove('open');
        this.launcher.style.transform = '';
        this.launcher.style.opacity = '';
    }

    handleSend() {
        const text = this.inputEl.value.trim();
        if (!text || this.isWaiting) return;

        this.inputEl.value = '';
        this.addMessage(text, 'user');
        this.sendToWebhook(text);
    }

    addMessage(text, sender) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `chatbot-msg chatbot-msg-${sender}`;

        const avatarEmoji = sender === 'user' ? '👤' : this.emoji;

        msgDiv.innerHTML = `
            <div class="chatbot-msg-avatar">${avatarEmoji}</div>
            <div class="chatbot-msg-bubble">${this.escapeHTML(text)}</div>
        `;

        this.messagesEl.appendChild(msgDiv);
        this.scrollToBottom();
    }

    addErrorMessage(text) {
        const msgDiv = document.createElement('div');
        msgDiv.className = 'chatbot-msg chatbot-msg-bot chatbot-msg-error';

        msgDiv.innerHTML = `
            <div class="chatbot-msg-avatar">⚠️</div>
            <div class="chatbot-msg-bubble">${this.escapeHTML(text)}</div>
        `;

        this.messagesEl.appendChild(msgDiv);
        this.scrollToBottom();
    }

    showTyping() {
        const typingDiv = document.createElement('div');
        typingDiv.className = 'chatbot-msg chatbot-msg-bot';
        typingDiv.id = `${this.name}-typing`;

        typingDiv.innerHTML = `
            <div class="chatbot-msg-avatar">${this.emoji}</div>
            <div class="chatbot-typing">
                <div class="chatbot-typing-dot"></div>
                <div class="chatbot-typing-dot"></div>
                <div class="chatbot-typing-dot"></div>
            </div>
        `;

        this.messagesEl.appendChild(typingDiv);
        this.scrollToBottom();
    }

    hideTyping() {
        const typingEl = document.getElementById(`${this.name}-typing`);
        if (typingEl) typingEl.remove();
    }

    async sendToWebhook(message) {
        this.isWaiting = true;
        this.sendBtn.style.opacity = '0.5';
        this.sendBtn.style.pointerEvents = 'none';
        this.showTyping();

        console.log(`[${this.name}] Sending to webhook:`, this.webhookUrl);
        console.log(`[${this.name}] Payload:`, { message, sessionId: this.sessionId });

        try {
            const response = await fetch(this.webhookUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json, text/plain, */*'
                },
                body: JSON.stringify({
                    message: message,
                    sessionId: this.sessionId,
                    chatInput: message,
                    action: 'sendMessage'
                })
            });

            this.hideTyping();

            console.log(`[${this.name}] Response status:`, response.status);

            if (!response.ok) throw new Error(`HTTP ${response.status}`);

            const rawText = await response.text();
            console.log(`[${this.name}] Raw response:`, rawText);

            if (!rawText || rawText.trim() === '') {
                this.addMessage('Response received but empty. Please try again.', 'bot');
                return;
            }

            let reply = '';
            try {
                const data = JSON.parse(rawText);
                console.log(`[${this.name}] Parsed JSON:`, data);

                // Handle various n8n response formats
                if (typeof data === 'string') {
                    reply = data;
                } else if (Array.isArray(data)) {
                    // n8n sometimes returns array of results
                    const first = data[0];
                    reply = first?.output || first?.response || first?.text || first?.message || JSON.stringify(first);
                } else if (data.output) {
                    reply = typeof data.output === 'string' ? data.output : JSON.stringify(data.output);
                } else if (data.response) {
                    reply = typeof data.response === 'string' ? data.response : JSON.stringify(data.response);
                } else if (data.text) {
                    reply = data.text;
                } else if (data.message) {
                    reply = data.message;
                } else if (data.result) {
                    reply = typeof data.result === 'string' ? data.result : JSON.stringify(data.result);
                } else if (data.data) {
                    reply = typeof data.data === 'string' ? data.data : JSON.stringify(data.data);
                } else {
                    reply = JSON.stringify(data);
                }
            } catch (jsonError) {
                // Response is plain text, not JSON
                console.log(`[${this.name}] Response is plain text`);
                reply = rawText;
            }

            this.addMessage(reply, 'bot');

        } catch (error) {
            this.hideTyping();
            console.error(`[${this.name}] Webhook error:`, error);
            this.addErrorMessage('Connection error — please check your webhook URL or try again later. Error: ' + error.message);
        } finally {
            this.isWaiting = false;
            this.sendBtn.style.opacity = '';
            this.sendBtn.style.pointerEvents = '';
        }
    }

    scrollToBottom() {
        requestAnimationFrame(() => {
            this.messagesEl.scrollTop = this.messagesEl.scrollHeight;
        });
    }

    escapeHTML(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// ============ Initialize Chatbots ============
document.addEventListener('DOMContentLoaded', () => {
    // Vyapar Buddy — Financial Knowledge Bot
    window.vyaparBot = new ChatBot({
        name: 'vyapar',
        emoji: '💼',
        webhookUrl: VYAPAR_WEBHOOK_URL,
        launcherId: 'vyaparLauncher',
        windowId: 'vyaparWindow',
        closeId: 'vyaparClose',
        messagesId: 'vyaparMessages',
        inputId: 'vyaparInput',
        sendId: 'vyaparSend'
    });

    // Sahyogi — WhatsApp Automation Helper
    window.saayakBot = new ChatBot({
        name: 'saayak',
        emoji: '🤖',
        webhookUrl: SAAYAK_WEBHOOK_URL,
        launcherId: 'saayakLauncher',
        windowId: 'saayakWindow',
        closeId: 'saayakClose',
        messagesId: 'saayakMessages',
        inputId: 'saayakInput',
        sendId: 'saayakSend'
    });
});
