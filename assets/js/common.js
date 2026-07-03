/* ============================================================
   旅遊規劃 — 共用 JS(v3)
   Rich UI:hero fact strip、bar chart、四季分組、compare table、
   visual timeline、色彩化 bus line、practical tiles、sub-spot 網格/表格切換
   ============================================================ */

(function () {
    'use strict';

    // ---------- 工具 ----------
    function escapeHtml(str) {
        if (str == null) return '';
        return String(str)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function hasAny(v) {
        if (v == null) return false;
        if (Array.isArray(v)) return v.length > 0;
        if (typeof v === 'object') return Object.keys(v).length > 0;
        return true;
    }
    function el(id) { return document.getElementById(id); }
    function get(obj, path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj); }
    // 隱藏 section 時,連帶隱藏它前面對應的 <h2>,避免孤兒標題
    function hideSection(c) {
        if (!c) return;
        c.style.display = 'none';
        let sib = c.previousElementSibling;
        if (sib && sib.tagName === 'H2') sib.style.display = 'none';
    }

    // ---------- 頂部導覽列 ----------
    function renderNav() {
        const el = document.getElementById('nav');
        if (!el) return;
        const root = el.dataset.root || '';
        const country = el.dataset.country || '';
        const trip = el.dataset.trip || '';
        const title = el.dataset.title || '';

        const parts = [];
        parts.push(`<a href="${root}index.html">🏠 總覽</a>`);
        if (country) parts.push(`<a href="${root}${country}/index.html">${countryLabel(country)}</a>`);
        if (trip && country) parts.push(`<a href="${root}${country}/trips/${trip}/index.html">📅 ${trip}</a>`);
        if (title) parts.push(`<span class="nav-title">${title}</span>`);

        el.className = 'nav';
        el.innerHTML = parts.join('');
    }
    function countryLabel(slug) {
        const map = { japan: '🇯🇵 日本', korea: '🇰🇷 韓國', taiwan: '🇹🇼 台灣' };
        return map[slug] || slug;
    }

    // ---------- 快速導航 ----------
    function renderQuickNav(containerId) {
        const c = el(containerId);
        if (!c) return;
        const sections = document.querySelectorAll('.container h2[id]');
        if (sections.length === 0) { c.style.display = 'none'; return; }
        const items = ['<span class="qn-label">跳至:</span>'];
        sections.forEach(s => {
            if (s.offsetParent === null) return;
            items.push(`<a href="#${s.id}">${s.textContent.replace(/^[^一-龥a-zA-Z]+/, '')}</a>`);
        });
        c.className = 'quick-nav';
        c.innerHTML = items.join('');
    }

    // ---------- Info.json 主控 ----------
    // 若頁面內已有 window.SPOT_INFO(inline JSON),優先使用,不 fetch;
    // 這樣雙擊 HTML(file://)也能運作,不需要 http server。
    // 否則(有 server 環境下)fetch infoJsonUrl。
    async function hydrateSpot(infoJsonUrl) {
        try {
            let info;
            if (window.SPOT_INFO && typeof window.SPOT_INFO === 'object') {
                info = window.SPOT_INFO;
            } else {
                const res = await fetch(infoJsonUrl);
                if (!res.ok) throw new Error(`fetch failed: ${res.status}`);
                info = await res.json();
            }
            document._info = info;

            const errors = [];
            const runs = [
                ['fillBasicFields', () => fillBasicFields(info)],
                ['renderQuickFactsStrip', () => renderQuickFactsStrip(info)],
                ['renderPhotos', () => renderPhotos(info.photos)],
                ['renderAlerts', () => renderAlerts(info.alerts)],
                ['renderOverview', () => renderOverview(info.overview)],
                ['renderSubSpots', () => renderSubSpots(info.sub_spots, info.coordinates)],
                ['renderTransportation', () => renderTransportation(info.transportation)],
                ['renderAccessFrom', () => renderAccessFrom(info.access_from_major_cities)],
                ['renderViewingTips', () => renderViewingTips(info.viewing_tips)],
                ['renderSeasonalCalendar', () => renderSeasonalCalendar(info.seasonal_calendar)],
                ['renderFood', () => renderFood(info.food)],
                ['renderLodging', () => renderLodging(info.lodging)],
                ['renderSampleRoutes', () => renderSampleRoutes(info.sample_routes)],
                ['renderPikminPostcards', () => renderPikminPostcards(info.pikmin_postcards, info.sub_spots)],
                ['renderPracticalNotes', () => renderPracticalNotes(info.practical_notes)],
                ['renderSources', () => renderSources(info.meta)],
                ['renderNotesForPlanners', () => renderNotesForPlanners(info.notes_for_planners)]
            ];
            for (const [name, fn] of runs) {
                try { fn(); }
                catch (e) {
                    console.error(`[hydrate] ${name} failed:`, e);
                    errors.push({ name, message: (e && e.message) || String(e), stack: e && e.stack });
                }
            }
            try { renderQuickNav('quick-nav'); } catch (e) { console.error('[hydrate] renderQuickNav failed:', e); }

            if (errors.length) showHydrateErrors(errors);

            document.dispatchEvent(new CustomEvent('spot:hydrated', { detail: info, errors }));
        } catch (err) {
            console.error('hydrateSpot fatal:', err);
            showHydrateErrors([{ name: 'hydrateSpot', message: (err && err.message) || String(err), stack: err && err.stack }]);
        }
    }

    // 頁面頂部顯示 render 錯誤(不用開 F12 也能看)
    function showHydrateErrors(errors) {
        const container = document.querySelector('.container');
        if (!container) return;
        const html = `<div class="alert alert-critical" style="margin-bottom:16px;">
            <div class="alert-icon">🚫</div>
            <div class="alert-body">
                <div class="alert-title">頁面渲染時發生 ${errors.length} 個錯誤(其他區塊已盡量渲染)</div>
                <div style="font-family:var(--font-mono);font-size:0.82rem;margin-top:6px;line-height:1.6;">
                    ${errors.map(e => `<div><strong>${escapeHtml(e.name)}</strong>: ${escapeHtml(e.message)}</div>`).join('')}
                </div>
                <div style="margin-top:6px;font-size:0.8rem;color:var(--color-text-muted);">請把此訊息回報給旅程總監;完整 stack 在瀏覽器 Console(F12)。</div>
            </div>
        </div>`;
        container.insertAdjacentHTML('afterbegin', html);
    }

    // ---------- 基本欄位 ----------
    function fillBasicFields(info) {
        document.querySelectorAll('[data-field]').forEach(el => {
            const key = el.dataset.field;
            const val = get(info, key);
            if (val === null || val === undefined || val === '') return;
            if (Array.isArray(val) && key === 'tags') {
                el.innerHTML = val.map(t => `<span class="tag">${escapeHtml(t)}</span>`).join('');
                return;
            }
            if (typeof val === 'object' && key === 'coordinates') {
                el.textContent = `${val.lat}, ${val.lng}`;
                return;
            }
            if (el.tagName === 'A' && key.endsWith('_url')) {
                el.href = val; el.target = '_blank'; el.rel = 'noopener';
                if (!el.textContent.trim() || el.textContent.trim() === '…') el.textContent = val;
                return;
            }
            el.textContent = val;
        });

        const gmapEl = document.querySelector('[data-field="google_maps_link"]');
        if (gmapEl) {
            const url = info.google_maps_url ||
                (info.coordinates ? `https://www.google.com/maps/search/?api=1&query=${info.coordinates.lat},${info.coordinates.lng}` : '#');
            gmapEl.href = url; gmapEl.target = '_blank'; gmapEl.rel = 'noopener';
        }

        if (info.name_zh) document.title = document.title.replace('{{name_zh}}', info.name_zh);
    }

    // ---------- Quick facts strip(頁首下的關鍵指標) ----------
    function renderQuickFactsStrip(info) {
        const header = document.querySelector('.page-header');
        if (!header) return;
        // 移除舊的(如果重複 hydrate)
        const old = header.querySelector('.quick-facts-strip');
        if (old) old.remove();

        const facts = [];
        if (info.recommended_duration_hours) {
            facts.push({ icon: '⏱', value: info.recommended_duration_hours, unit: 'h', label: '建議停留' });
        }
        if (hasAny(info.sub_spots)) {
            facts.push({ icon: '📍', value: info.sub_spots.length, unit: '個', label: '細分景點' });
        }
        const pkCount = info.pikmin_postcards && hasAny(info.pikmin_postcards.images) ? info.pikmin_postcards.images.length : 0;
        if (pkCount) {
            facts.push({ icon: '🟢', value: pkCount, unit: '張', label: '皮可敏明信片' });
        }
        if (hasAny(info.sample_routes)) {
            facts.push({ icon: '🛤️', value: info.sample_routes.length, unit: '條', label: '示範動線' });
        }
        if (hasAny(info.best_seasons)) {
            const seasonMap = { spring: '春', summer: '夏', autumn: '秋', winter: '冬' };
            facts.push({ icon: '🌸', value: info.best_seasons.map(s => seasonMap[s] || s).join(''), label: '最佳季節' });
        }
        if (hasAny(info.access_from_major_cities)) {
            const totalOptions = info.access_from_major_cities.reduce((s, o) => s + (o.options ? o.options.length : 0), 0);
            if (totalOptions) facts.push({ icon: '🚄', value: totalOptions, unit: '種', label: '前往方式' });
        }
        if (!facts.length) return;

        const html = `<div class="quick-facts-strip">${facts.map(f => `
            <div class="fact-item">
                <span class="fact-icon">${f.icon}</span>
                <div class="fact-value">${escapeHtml(f.value)}${f.unit ? `<span class="unit">${escapeHtml(f.unit)}</span>` : ''}</div>
                <div class="fact-label">${escapeHtml(f.label)}</div>
            </div>`).join('')}</div>`;
        header.insertAdjacentHTML('beforeend', html);
    }

    // ---------- Photos hero grid(area 級大圖 gallery) ----------
    function renderPhotos(photos) {
        const c = el('photos');
        if (!c) return;
        if (!hasAny(photos)) { c.style.display = 'none'; return; }
        const count = Math.min(photos.length, 8);
        const items = photos.slice(0, count).map(p => {
            const cap = (p.caption || p.credit)
                ? `<figcaption>${p.caption ? escapeHtml(p.caption) : ''}${p.credit ? `<span class="credit">${escapeHtml(p.credit)}</span>` : ''}</figcaption>`
                : '';
            return `<figure data-lightbox-src="${escapeHtml(p.file)}">
                <img src="${escapeHtml(p.file)}" alt="${escapeHtml(p.alt || p.caption || '')}" loading="lazy">
                ${cap}
            </figure>`;
        }).join('');
        c.className = 'photos-hero-grid';
        c.dataset.count = String(count);
        c.innerHTML = items;
    }

    // ---------- Alerts ----------
    function renderAlerts(alerts) {
        const c = el('alerts');
        if (!c) return;
        if (!hasAny(alerts)) { c.style.display = 'none'; return; }
        c.className = 'alerts-container';
        c.innerHTML = alerts.map(a => {
            const icon = a.level === 'critical' ? '🚫' : a.level === 'warning' ? '⚠️' : 'ℹ️';
            const dateStr = a.date_range
                ? `<div class="alert-date">📅 ${a.date_range.start} ~ ${a.date_range.end}</div>` : '';
            return `<div class="alert alert-${escapeHtml(a.level || 'info')}">
                <div class="alert-icon">${icon}</div>
                <div class="alert-body">
                    <div class="alert-title">${escapeHtml(a.title || '')}</div>
                    ${dateStr}
                    <div>${escapeHtml(a.description || '')}</div>
                </div>
            </div>`;
        }).join('');
    }

    // ---------- Overview ----------
    function renderOverview(overview) {
        const c = el('overview');
        if (!c || !hasAny(overview)) { hideSection(c); return; }
        const parts = [];
        if (overview.geography || overview.hub) {
            parts.push('<table class="info-table">');
            if (overview.geography) parts.push(`<tr><th>地理</th><td>${escapeHtml(overview.geography)}</td></tr>`);
            if (overview.hub) parts.push(`<tr><th>交通樞紐</th><td>${escapeHtml(overview.hub)}</td></tr>`);
            parts.push('</table>');
        }
        if (hasAny(overview.sub_areas)) {
            parts.push(`<div class="overview-areas">${
                overview.sub_areas.map(a => `<div class="area-cell"><strong>${escapeHtml(a.name)}</strong>${escapeHtml(a.description)}</div>`).join('')
            }</div>`);
        }
        c.innerHTML = parts.join('');
    }

    // ---------- Sub-spots(網格 + 表格切換) ----------
    function renderSubSpots(subSpots, areaCoords) {
        const c = el('sub-spots');
        if (!c || !hasAny(subSpots)) { hideSection(c); return; }

        const gridHtml = subSpots.map((s, i) => renderSubSpotCard(s, i + 1)).join('');
        const tableHtml = renderSubSpotTable(subSpots);

        c.innerHTML = `
            <div id="sub-spots-map" class="mini-map"></div>
            <div class="sub-spot-toolbar">
                <span class="count-chip">📍 共 ${subSpots.length} 個細分景點</span>
                <div class="view-toggle" role="tablist">
                    <button class="active" data-view="grid">🔲 網格</button>
                    <button data-view="table">📋 表格</button>
                </div>
            </div>
            <div class="sub-spot-grid" id="sub-spot-grid">${gridHtml}</div>
            <div class="sub-spot-table-wrap" id="sub-spot-table" style="display:none;">${tableHtml}</div>
        `;

        c.querySelectorAll('.view-toggle button').forEach(btn => {
            btn.addEventListener('click', () => {
                c.querySelectorAll('.view-toggle button').forEach(b => b.classList.toggle('active', b === btn));
                const grid = el('sub-spot-grid'), tbl = el('sub-spot-table');
                if (btn.dataset.view === 'grid') { grid.style.display = ''; tbl.style.display = 'none'; }
                else { grid.style.display = 'none'; tbl.style.display = ''; }
            });
        });

        if (typeof L !== 'undefined') {
            const map = L.map('sub-spots-map');
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                maxZoom: 19, attribution: '© OpenStreetMap'
            }).addTo(map);
            const bounds = [];
            subSpots.forEach((s, i) => {
                if (!s.coordinates) return;
                const { lat, lng } = s.coordinates;
                const icon = s.pikmin_postcard_hint ? pikminIcon(i + 1) : numberIcon(i + 1);
                const marker = L.marker([lat, lng], { icon }).addTo(map);
                const badge = s.pikmin_postcard_hint ? '<span class="tag tag-pikmin">🟢 明信片機位</span>' : '';
                marker.bindPopup(`<h4>${i + 1}. ${escapeHtml(s.name_zh || s.slug)}</h4><p>${escapeHtml((s.features && s.features[0]) || '')}</p><p>${badge}</p><p><a href="#sub-${escapeHtml(s.slug)}">看詳情 ↓</a></p>`);
                bounds.push([lat, lng]);
            });
            if (bounds.length) map.fitBounds(bounds, { padding: [30, 30] });
            else if (areaCoords) map.setView([areaCoords.lat, areaCoords.lng], 12);
        }
    }
    // 依 tags/type/名稱自動決定縮圖主題(fallback,用戶未提供 thumbnail 時)
    const THUMB_RULES = [
        { pattern: /櫻|桜|cherry/i, icon: '🌸', cls: 'th-cherry' },
        { pattern: /紅葉|楓|momiji|maple/i, icon: '🍁', cls: 'th-momiji' },
        { pattern: /花火|hanabi|firework/i, icon: '🎆', cls: 'th-photo' },
        { pattern: /薰衣草|鬱金香|コキア|花田|flower|lavender|tulip/i, icon: '🌷', cls: 'th-flower' },
        { pattern: /湧泉|spring water|八海/, icon: '💧', cls: 'th-spring' },
        { pattern: /纜車|ropeway|全景/, icon: '🚡', cls: 'th-view' },
        { pattern: /展望|景觀|view|panorama|パノラマ/i, icon: '🌅', cls: 'th-view' },
        { pattern: /遊船|遊覽船|cruise|kisen/i, icon: '⛵', cls: 'th-cruise' },
        { pattern: /橋|bridge|ohashi/i, icon: '🌉', cls: 'th-bridge' },
        { pattern: /美術|藝術|藝廊|art|museum|forest/i, icon: '🎨', cls: 'th-museum' },
        { pattern: /神社|shrine|torii|鳥居/i, icon: '⛩️', cls: 'th-shrine' },
        { pattern: /寺|temple/i, icon: '🏯', cls: 'th-temple' },
        { pattern: /樂園|theme|遊樂|fuji-q/i, icon: '🎢', cls: 'th-theme' },
        { pattern: /村|茅葺|里|文化|traditional|village|iyashi/i, icon: '🏘️', cls: 'th-landmark' },
        { pattern: /美食|food|レストラン|餐廳/i, icon: '🍜', cls: 'th-food' },
        { pattern: /溫泉|onsen/i, icon: '♨️', cls: 'th-onsen' },
        { pattern: /遺產|世界/i, icon: '🗾', cls: 'th-landmark' },
        { pattern: /公園|park/i, icon: '🌳', cls: 'th-park' },
        { pattern: /山|mountain/i, icon: '🗻', cls: 'th-mountain' },
        { pattern: /湖|lake/i, icon: '🏞️', cls: 'th-lake' },
        { pattern: /自然|nature/i, icon: '🌿', cls: 'th-nature' },
        { pattern: /拍照|機位|photo/i, icon: '📷', cls: 'th-photo' },
        { pattern: /屋台|street food|夜市|市場/i, icon: '🍢', cls: 'th-food' },
        { pattern: /塔|tower/i, icon: '🗼', cls: 'th-view' },
        { pattern: /泛舟|舟遊|川下り|river cruise|川船/i, icon: '🛶', cls: 'th-cruise' },
        { pattern: /復古|レトロ|retro/i, icon: '🏛️', cls: 'th-landmark' },
        { pattern: /水族館|aquarium/i, icon: '🐠', cls: 'th-nature' },
        { pattern: /藤|wisteria/i, icon: '🌸', cls: 'th-flower' },
        { pattern: /海峽|straits/i, icon: '🌊', cls: 'th-lake' }
    ];
    function pickThumbTheme(s) {
        const searchStrings = [
            ...(s.tags || []),
            ...(s.type || []),
            s.name_zh || '',
            s.name_en || '',
            ...(s.features || []).slice(0, 1)
        ].map(String);
        for (const rule of THUMB_RULES) {
            for (const t of searchStrings) {
                if (rule.pattern.test(t)) return rule;
            }
        }
        return { icon: '📍', cls: '' };
    }
    function renderThumb(s, idx) {
        const theme = pickThumbTheme(s);
        const content = s.thumbnail
            ? `<img src="${escapeHtml(s.thumbnail)}" alt="${escapeHtml(s.name_zh || '')}" loading="lazy">`
            : `<span class="thumb-icon">${theme.icon}</span>`;
        return `<div class="sub-spot-thumb ${theme.cls}">
            ${content}
            <span class="thumb-idx">${idx}</span>
            ${!s.thumbnail && s.name_zh ? `<span class="thumb-name">${escapeHtml(s.name_zh)}</span>` : ''}
        </div>`;
    }
    function renderMiniThumb(s) {
        const theme = pickThumbTheme(s);
        const content = s.thumbnail
            ? `<img src="${escapeHtml(s.thumbnail)}" alt="">`
            : theme.icon;
        return `<div class="mini-thumb ${theme.cls}">${content}</div>`;
    }

    function renderSubSpotCard(s, idx) {
        const features = hasAny(s.features)
            ? `<ul class="features">${s.features.map(f => `<li>${escapeHtml(f)}</li>`).join('')}</ul>` : '';
        const badge = s.pikmin_postcard_hint ? `<span class="pikmin-badge">🟢 明信片</span>` : '';
        const hasDetail = hasAny(s.gallery) || s.detailed_description || hasAny(s.own_food_recommendations);
        const detailBtn = hasDetail
            ? `<button class="detail-btn" data-detail-slug="${escapeHtml(s.slug)}" title="查看詳細資訊">🔍 詳情</button>`
            : '';
        const meta = [];
        if (s.opening_hours) meta.push(`<span>🕐 <strong>${escapeHtml(s.opening_hours)}</strong></span>`);
        if (s.admission_fee) meta.push(`<span>💴 ${escapeHtml(s.admission_fee)}</span>`);
        if (s.duration_minutes) meta.push(`<span>⏱ 約 ${s.duration_minutes} 分</span>`);
        if (s.bus_access) meta.push(`<span>🚌 ${escapeHtml(s.bus_access)}</span>`);
        const alertRef = s.alert_ref ? `<div class="alert alert-warning" style="margin-top:8px;font-size:0.85rem;padding:6px 10px;">⚠️ ${escapeHtml(s.alert_ref)}</div>` : '';
        const gmapUrl = s.google_maps_url || (s.coordinates
            ? `https://www.google.com/maps/search/?api=1&query=${s.coordinates.lat},${s.coordinates.lng}` : null);
        const actions = [];
        if (gmapUrl) actions.push(`<a href="${gmapUrl}" target="_blank" rel="noopener">📍 Google Maps</a>`);
        if (s.official_url) actions.push(`<a href="${escapeHtml(s.official_url)}" target="_blank" rel="noopener">🌐 官網</a>`);
        const cardCls = 'sub-spot-card' + (s.pikmin_postcard_hint ? ' has-pikmin' : '');

        return `<div class="${cardCls}" id="sub-${escapeHtml(s.slug)}">
            ${badge}
            ${detailBtn}
            ${renderThumb(s, idx)}
            <div class="card-body">
                <h4>${escapeHtml(s.name_zh || s.slug)}</h4>
                ${s.name_en ? `<div class="subtitle">${escapeHtml(s.name_en)}</div>` : ''}
                ${features}
                ${alertRef}
                ${meta.length ? `<div class="meta">${meta.join('')}</div>` : ''}
                ${actions.length ? `<div class="actions">${actions.join('')}</div>` : ''}
            </div>
        </div>`;
    }

    // ---------- Sub-spot 詳情 Modal ----------
    function openSubSpotModal(s) {
        let modal = document.getElementById('subspot-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'subspot-modal';
            modal.className = 'subspot-modal hidden';
            modal.innerHTML = `
                <div class="subspot-modal-panel">
                    <div class="subspot-modal-header">
                        <div>
                            <h3 class="modal-title"></h3>
                            <div class="subtitle modal-subtitle"></div>
                        </div>
                        <button class="subspot-modal-close" aria-label="關閉">×</button>
                    </div>
                    <div class="subspot-modal-body"></div>
                </div>`;
            document.body.appendChild(modal);
            modal.querySelector('.subspot-modal-close').addEventListener('click', closeSubSpotModal);
            modal.addEventListener('click', (e) => { if (e.target === modal) closeSubSpotModal(); });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeSubSpotModal();
            });
        }
        modal.querySelector('.modal-title').textContent = s.name_zh || s.slug;
        modal.querySelector('.modal-subtitle').textContent = [s.name_en, s.name_ja].filter(Boolean).join(' · ');

        const parts = [];
        if (hasAny(s.gallery)) {
            parts.push(`<div class="modal-gallery">${s.gallery.map(g => `
                <figure data-lightbox-src="${escapeHtml(g.file)}">
                    <img src="${escapeHtml(g.file)}" alt="${escapeHtml(g.caption || '')}" loading="lazy">
                    ${g.caption ? `<figcaption>${escapeHtml(g.caption)}</figcaption>` : ''}
                </figure>`).join('')}</div>`);
        }
        if (s.detailed_description) {
            const paras = s.detailed_description.split(/\n\s*\n/).map(p => `<p>${escapeHtml(p)}</p>`).join('');
            parts.push(`<div class="modal-desc">${paras}</div>`);
        }
        if (hasAny(s.own_food_recommendations)) {
            parts.push(`<div class="modal-food">
                <h5>🍜 專屬美食</h5>
                ${s.own_food_recommendations.map(f => `<div class="food-item">
                    <strong>${escapeHtml(f.name)}</strong>${f.notes ? ` · <span class="muted">${escapeHtml(f.notes)}</span>` : ''}
                </div>`).join('')}
            </div>`);
        }
        modal.querySelector('.subspot-modal-body').innerHTML = parts.join('');
        modal.classList.remove('hidden');
    }
    function closeSubSpotModal() {
        const modal = document.getElementById('subspot-modal');
        if (modal) modal.classList.add('hidden');
    }
    function attachSubSpotDetailHandler() {
        document.addEventListener('click', (e) => {
            const btn = e.target.closest('.detail-btn[data-detail-slug]');
            if (!btn) return;
            e.preventDefault();
            const slug = btn.dataset.detailSlug;
            const info = document._info;
            const sub = ((info && info.sub_spots) || []).find(x => x.slug === slug);
            if (sub) openSubSpotModal(sub);
        });
    }
    function renderSubSpotTable(subSpots) {
        return `<table class="sub-spot-table">
            <thead><tr>
                <th class="col-idx">#</th>
                <th class="col-thumb"></th>
                <th class="col-name">景點</th>
                <th>特色</th>
                <th class="col-time">營業時間</th>
                <th class="col-fee">費用</th>
                <th class="col-duration">停留</th>
                <th style="text-align:center;">明信片</th>
                <th>連結</th>
            </tr></thead>
            <tbody>${subSpots.map((s, i) => `<tr>
                <td class="col-idx">${i + 1}</td>
                <td class="col-thumb">${renderMiniThumb(s)}</td>
                <td class="col-name">${escapeHtml(s.name_zh || s.slug)}${s.name_en ? `<span class="en">${escapeHtml(s.name_en)}</span>` : ''}</td>
                <td class="features-cell">${hasAny(s.features) ? escapeHtml(s.features[0]) : '—'}</td>
                <td class="col-time">${escapeHtml(s.opening_hours || '—')}</td>
                <td class="col-fee">${escapeHtml(s.admission_fee || '—')}</td>
                <td class="col-duration">${s.duration_minutes ? s.duration_minutes + ' 分' : '—'}</td>
                <td style="text-align:center;">${s.pikmin_postcard_hint ? '<span class="pikmin-icon" title="有明信片機位">🟢</span>' : '—'}</td>
                <td><a href="#sub-${escapeHtml(s.slug)}">看詳情</a></td>
            </tr>`).join('')}</tbody>
        </table>`;
    }

    // ---------- Transportation ----------
    function renderTransportation(t) {
        const c = el('transportation');
        if (!c || !hasAny(t)) { hideSection(c); return; }
        const parts = [];

        if (t.local_bus) {
            const b = t.local_bus;
            const lines = hasAny(b.lines) ? `<div class="option-cards">${b.lines.map(l => {
                const cls = /紅|Red|red/i.test(l.name) ? 'line-red'
                    : /綠|Green|green/i.test(l.name) ? 'line-green'
                    : /藍|Blue|blue/i.test(l.name) ? 'line-blue' : '';
                const dot = cls === 'line-red' ? '🔴' : cls === 'line-green' ? '🟢' : cls === 'line-blue' ? '🔵' : '🚌';
                return renderOptionCard({
                    route: l.route, frequency: l.frequency, usage: l.usage
                }, { icon: dot, title: l.name, className: cls });
            }).join('')}</div>` : '';

            const passes = hasAny(b.passes)
                ? `<table class="compare-table">
                    <thead><tr><th>票券</th><th>成人價</th><th>備註</th></tr></thead>
                    <tbody>${b.passes.map(p => `<tr>
                        <td class="cell-primary">${escapeHtml(p.name)}</td>
                        <td class="cell-mono">${p.price_adult} 円</td>
                        <td>${escapeHtml(p.notes || '')}</td>
                    </tr>`).join('')}</tbody>
                </table>` : '';

            parts.push(`<div class="transport-block">
                <h4>🚌 ${escapeHtml(b.system_name || '當地公車')}</h4>
                ${b.hub ? `<p class="muted">起訖:${escapeHtml(b.hub)} · 單次成人 ${b.fare_single_adult} 円 ${b.ic_card_supported === false ? '(不支援 IC 卡)' : ''}</p>` : ''}
                ${lines}
                ${passes}
                ${b.notes ? `<p class="muted">📌 ${escapeHtml(b.notes)}</p>` : ''}
            </div>`);
        }
        if (t.bike) {
            const bk = t.bike;
            parts.push(`<div class="transport-block">
                <h4>🚲 自行車</h4>
                <table class="info-table">
                    ${bk.rental_price_start_regular ? `<tr><th>租金</th><td>一般 ${bk.rental_price_start_regular} 円起 / 電動 ${bk.rental_price_start_electric} 円起</td></tr>` : ''}
                    ${bk.loop_distance_km ? `<tr><th>一圈距離</th><td>約 ${bk.loop_distance_km} km</td></tr>` : ''}
                    ${bk.loop_duration_hours_relaxed ? `<tr><th>一圈所需時間</th><td>悠閒 ${bk.loop_duration_hours_relaxed} h / 含拍照午餐 ${bk.loop_duration_hours_with_stops} h</td></tr>` : ''}
                    ${bk.recommended_half_day_route ? `<tr><th>半日推薦</th><td>${escapeHtml(bk.recommended_half_day_route)}</td></tr>` : ''}
                    ${bk.cautions ? `<tr><th>⚠️ 注意</th><td>${escapeHtml(bk.cautions)}</td></tr>` : ''}
                </table>
            </div>`);
        }
        if (hasAny(t.walk_estimates)) {
            parts.push(`<div class="transport-block">
                <h4>🚶 步行參考</h4>
                <table class="compare-table">
                    <thead><tr><th>起點</th><th>終點</th><th style="text-align:right;">時間</th></tr></thead>
                    <tbody>${t.walk_estimates.map(w => `<tr>
                        <td class="cell-primary">${escapeHtml(w.from)}</td>
                        <td>${escapeHtml(w.to)}</td>
                        <td class="cell-mono" style="text-align:right;">${w.minutes} 分</td>
                    </tr>`).join('')}</tbody>
                </table>
            </div>`);
        }
        if (t.taxi) {
            const tx = t.taxi;
            parts.push(`<div class="transport-block">
                <h4>🚕 計程車 / 包車</h4>
                <table class="info-table">
                    ${tx.starting_fare ? `<tr><th>起跳</th><td>${tx.starting_fare} 円</td></tr>` : ''}
                    ${tx.typical_full_loop_fare ? `<tr><th>典型單程/一圈跳表</th><td>約 ${escapeHtml(tx.typical_full_loop_fare)} 円</td></tr>` : ''}
                    ${tx.guided_charter_2h ? `<tr><th>觀光包車 2h</th><td>${escapeHtml(tx.guided_charter_2h)} 円</td></tr>` : ''}
                    ${tx.notes ? `<tr><th>備註</th><td>${escapeHtml(tx.notes)}</td></tr>` : ''}
                </table>
            </div>`);
        }
        c.innerHTML = parts.join('');
    }

    // ---------- Access from major cities(卡片式,長 notes 摺疊) ----------
    function pickAccessIcon(mode) {
        if (/巴士|バス|bus/i.test(mode)) return '🚌';
        if (/特急|新幹線|回遊|shinkansen|express|jr/i.test(mode)) return '🚄';
        if (/包車|charter|接送|shuttle/i.test(mode)) return '🚐';
        if (/自駕|drive|driving/i.test(mode)) return '🚗';
        if (/飛|fly|air/i.test(mode)) return '✈️';
        if (/船|ferry/i.test(mode)) return '⛴️';
        return '🚉';
    }
    function renderOptionCard(o, opts) {
        opts = opts || {};
        const chips = [];
        if (o.duration) chips.push(`<span class="chip chip-time">⏱ ${escapeHtml(o.duration)}</span>`);
        const costTxt = o.cost || (o.cost_total != null ? `${o.cost_total} 円` : null);
        if (costTxt) chips.push(`<span class="chip chip-cost">💴 ${escapeHtml(costTxt)}</span>`);
        if (o.frequency) chips.push(`<span class="chip chip-freq">🔄 ${escapeHtml(o.frequency)}</span>`);
        if (o.usage) chips.push(`<span class="chip chip-usage">${escapeHtml(o.usage)}</span>`);

        // 詳情內容(cost_breakdown、notes、booking link 等)
        const kvs = [];
        if (o.cost_breakdown) kvs.push(`<div class="kv"><strong>費用明細:</strong>${escapeHtml(o.cost_breakdown)}</div>`);
        if (o.notes) kvs.push(`<div class="kv">${escapeHtml(o.notes)}</div>`);
        const bookLink = o.booking_url
            ? `<a class="booking-link" href="${escapeHtml(o.booking_url)}" target="_blank" rel="noopener">🎫 訂票 / 資訊</a>` : '';
        const hasDetail = kvs.length || bookLink;

        const icon = opts.icon || '';
        const titleText = opts.title || o.mode || '';
        const routeLine = o.route ? `<p class="oc-route">📍 ${escapeHtml(o.route)}</p>` : '';

        return `<div class="option-card ${opts.className || ''}">
            <h5>${icon} ${escapeHtml(titleText)}</h5>
            ${chips.length ? `<div class="chips">${chips.join('')}</div>` : ''}
            ${routeLine}
            ${hasDetail ? `<details>
                <summary>詳細資訊</summary>
                ${kvs.join('')}
                ${bookLink}
            </details>` : ''}
        </div>`;
    }
    function renderAccessFrom(list) {
        const c = el('access-from');
        if (!c || !hasAny(list)) { hideSection(c); return; }
        c.innerHTML = list.map(origin => {
            if (!hasAny(origin.options)) return '';
            const cards = origin.options.map(o =>
                renderOptionCard(o, { icon: pickAccessIcon(o.mode), title: o.mode })
            ).join('');
            return `<div class="transport-block">
                <h4>🚉 從 ${escapeHtml(origin.origin)} 出發</h4>
                <div class="option-cards">${cards}</div>
            </div>`;
        }).join('');
    }

    // ---------- Viewing tips(v3 generic:陣列 + row.type) ----------
    // 新 schema:陣列,每個 tip 有 title/icon/rows/footnote,row.type 支援
    //   預設 kv(label+value)、bar-chart、list、spots、note
    // 舊 schema:物件形式(sakasa_fuji / sunrise_sunset / diamond_fuji_note / fuji_visibility)
    //   自動轉為新陣列並印 deprecation warning。
    function normalizeViewingTips(v) {
        if (Array.isArray(v)) return v;
        if (!v || typeof v !== 'object') return [];
        console.warn('[viewing_tips] 舊物件格式 deprecated,請改為陣列(見 FORMAT_RULES §2.8)。');
        const arr = [];
        if (v.sakasa_fuji) {
            const s = v.sakasa_fuji;
            const rows = [];
            if (hasAny(s.conditions)) rows.push({ type: 'list', label: '成立條件', items: s.conditions });
            if (s.best_time) rows.push({ label: '最佳時段', value: s.best_time });
            if (hasAny(s.best_spots)) rows.push({ type: 'spots', label: '拍照名點', tags: s.best_spots });
            arr.push({ title: s.title || '逆富士', icon: '📷', rows });
        }
        if (v.sunrise_sunset) {
            const ss = v.sunrise_sunset;
            const rows = [];
            if (ss.sunrise) rows.push({ label: '日出', value: ss.sunrise });
            if (ss.sunset) rows.push({ label: '日落', value: ss.sunset });
            arr.push({ title: '日出 / 日落', icon: '🌅', rows });
        }
        if (v.diamond_fuji_note) {
            arr.push({ title: '鑽石富士', icon: '💎', rows: [{ type: 'note', value: v.diamond_fuji_note }] });
        }
        if (v.fuji_visibility) {
            const fv = v.fuji_visibility;
            const rows = [];
            if (fv.annual_average_percent != null) rows.push({ type: 'bar-chart', label: '年平均', percent: fv.annual_average_percent });
            if (fv.winter_percent != null) rows.push({ type: 'bar-chart', label: '冬季 (11–2 月)', percent: fv.winter_percent });
            if (fv.summer_percent != null) rows.push({ type: 'bar-chart', label: '夏季 (6–8 月)', percent: fv.summer_percent });
            arr.push({ title: '富士山可見度', icon: '👀', rows, footnote: fv.notes });
        }
        return arr;
    }
    function renderVtRow(row) {
        const label = row.label ? `<span class="vt-label">${escapeHtml(row.label)}</span>` : '<span></span>';
        if (row.type === 'bar-chart') {
            return `<div class="vt-row">
                ${label}
                <div class="vt-value">
                    <div class="bar-chart-row" style="grid-template-columns:1fr 60px;">
                        <div class="bar-track"><div class="bar-fill" style="width:${row.percent}%"></div></div>
                        <span class="bar-value">${row.percent}%</span>
                    </div>
                </div>
            </div>`;
        }
        if (row.type === 'list') {
            const items = (row.items || []).map(i => `<li>${escapeHtml(i)}</li>`).join('');
            return `<div class="vt-row">${label}<div class="vt-value"><ul>${items}</ul></div></div>`;
        }
        if (row.type === 'spots') {
            const tags = (row.tags || []).map(t => `<span class="tag">${escapeHtml(t)}</span>`).join(' ');
            return `<div class="vt-row">${label}<div class="vt-value">${tags}</div></div>`;
        }
        if (row.type === 'note') {
            return `<div class="vt-row vt-note"><div class="vt-value">${escapeHtml(row.value || '')}</div></div>`;
        }
        return `<div class="vt-row">${label}<div class="vt-value">${escapeHtml(row.value || '')}</div></div>`;
    }
    function renderViewingTips(v) {
        const c = el('viewing-tips');
        if (!c) return;
        const tips = normalizeViewingTips(v);
        if (!tips.length) { hideSection(c); return; }
        c.innerHTML = tips.map(t => `<div class="vt-block">
            <h4>${t.icon ? escapeHtml(t.icon) + ' ' : ''}${escapeHtml(t.title || '')}</h4>
            ${(t.rows || []).map(renderVtRow).join('')}
            ${t.footnote ? `<div class="vt-footnote">${escapeHtml(t.footnote)}</div>` : ''}
        </div>`).join('');
    }

    // ---------- Seasonal calendar(四季分組) ----------
    function renderSeasonalCalendar(cal) {
        const c = el('seasonal-calendar');
        if (!c || !hasAny(cal)) { hideSection(c); return; }
        const groups = {
            spring: { name: '🌸 春', months: '3–5 月', items: [] },
            summer: { name: '☀️ 夏', months: '6–8 月', items: [] },
            autumn: { name: '🍁 秋', months: '9–11 月', items: [] },
            winter: { name: '❄️ 冬', months: '12–2 月', items: [] }
        };
        cal.forEach(m => {
            const g = m.month >= 3 && m.month <= 5 ? 'spring'
                : m.month >= 6 && m.month <= 8 ? 'summer'
                : m.month >= 9 && m.month <= 11 ? 'autumn' : 'winter';
            groups[g].items.push(m);
        });
        c.className = 'seasonal-groups';
        c.innerHTML = Object.entries(groups).map(([key, g]) => {
            if (!g.items.length) return '';
            const rows = g.items.map(m => `<div class="month-row">
                <span class="month-num">${m.month}</span>
                <div>
                    <div class="themes">${(m.themes || []).map(escapeHtml).join('、')}</div>
                    ${m.highlights ? `<div class="highlights">${escapeHtml(m.highlights)}</div>` : ''}
                </div>
            </div>`).join('');
            return `<div class="season-group ${key}">
                <div class="group-header">
                    <span class="group-title">${g.name}</span>
                    <span class="group-months">${g.months}</span>
                </div>
                ${rows}
            </div>`;
        }).join('');
    }

    // ---------- Food(表格化) ----------
    function renderFood(f) {
        const c = el('food');
        if (!c || !hasAny(f)) { hideSection(c); return; }
        const parts = [];
        if (hasAny(f.specialties)) {
            parts.push(`<h4>🍜 名物</h4>
                <table class="compare-table">
                    <thead><tr><th>名物</th><th>說明</th></tr></thead>
                    <tbody>${f.specialties.map(s => `<tr>
                        <td class="cell-primary">${escapeHtml(s.name)}</td>
                        <td>${escapeHtml(s.description || '')}</td>
                    </tr>`).join('')}</tbody>
                </table>`);
        }
        if (hasAny(f.restaurants)) {
            const cards = f.restaurants.map(r => {
                const idAttr = r.id ? ` id="rest-${escapeHtml(r.id)}"` : '';
                return `<div class="restaurant-card"${idAttr}>
                    <h5>${escapeHtml(r.name)}${r.type ? `<span class="type">${escapeHtml(r.type)}</span>` : ''}</h5>
                    ${r.signature ? `<div class="rc-signature">🥇 ${escapeHtml(r.signature)}</div>` : ''}
                    ${r.address ? `<div class="rc-address">📍 ${escapeHtml(r.address)}</div>` : ''}
                    ${r.notes ? `<div class="rc-notes">${escapeHtml(r.notes)}</div>` : ''}
                </div>`;
            }).join('');
            parts.push(`<h4>🍽️ 推薦店家</h4>${cards}`);
        }
        if (f.convenience_note) {
            parts.push(`<div class="alert alert-info" style="margin-top:12px;"><div class="alert-icon">💡</div><div class="alert-body">${escapeHtml(f.convenience_note)}</div></div>`);
        }
        c.innerHTML = parts.join('');
    }

    // ---------- Lodging(區域對比表 + 推薦清單) ----------
    function renderLodging(l) {
        const c = el('lodging');
        if (!c || !hasAny(l && l.areas)) { hideSection(c); return; }
        const compareTable = `<table class="compare-table">
            <thead><tr>
                <th>住宿區</th><th>優點</th><th>缺點</th><th>推薦數</th>
            </tr></thead>
            <tbody>${l.areas.map(a => `<tr>
                <td class="cell-primary">${escapeHtml(a.area)}</td>
                <td><ul style="margin:0;padding-left:16px;">${(a.pros || []).map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul></td>
                <td><ul style="margin:0;padding-left:16px;">${(a.cons || []).map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul></td>
                <td class="cell-mono" style="text-align:center;">${(a.recommendations || []).length} 家</td>
            </tr>`).join('')}</tbody>
        </table>`;

        const recBlocks = l.areas.map(a => hasAny(a.recommendations)
            ? `<div class="lodging-area">
                <h4>${escapeHtml(a.area)}</h4>
                <table class="compare-table">
                    <thead><tr><th>旅館</th><th>類型</th><th>特色</th></tr></thead>
                    <tbody>${a.recommendations.map(r => `<tr>
                        <td class="cell-primary">${escapeHtml(r.name)}</td>
                        <td><span class="tag">${escapeHtml(r.category || '—')}</span></td>
                        <td>${escapeHtml(r.notes || '')}</td>
                    </tr>`).join('')}</tbody>
                </table>
            </div>` : '').join('');

        c.innerHTML = `<h4>住宿區域比較</h4>${compareTable}<h4>推薦旅館</h4>${recBlocks}`;
    }

    // ---------- Sample routes(tabs + 視覺時間軸 + refs chips + mini-map) ----------
    function renderTimelineNode(s, subSpots, restaurants) {
        const refs = s.refs || {};
        const chips = [];
        (refs.sub_spots || []).forEach(slug => {
            const sub = subSpots.find(x => x.slug === slug);
            const label = sub ? sub.name_zh : slug;
            chips.push(`<a class="ref-chip ref-sub" href="#sub-${escapeHtml(slug)}">📍 ${escapeHtml(label)}</a>`);
        });
        (refs.restaurants || []).forEach(rid => {
            const rest = restaurants.find(x => x.id === rid);
            const label = rest ? rest.name : rid;
            chips.push(`<a class="ref-chip ref-rest" href="#rest-${escapeHtml(rid)}">🍽️ ${escapeHtml(label)}</a>`);
        });
        return `<div class="timeline-node">
            <span class="time-chip">${escapeHtml(s.time || '')}</span>
            <div class="activity-line">${escapeHtml(s.activity || '')}</div>
            ${s.note ? `<div class="activity-note">${escapeHtml(s.note)}</div>` : ''}
            ${chips.length ? `<div class="ref-chips">${chips.join('')}</div>` : ''}
        </div>`;
    }
    // 為單條路線建立 mini-map。回傳 map instance,tab 切換時 invalidateSize。
    function renderRouteMiniMap(route, subSpots, containerId) {
        const el = document.getElementById(containerId);
        if (!el || typeof L === 'undefined') return null;
        const points = [];
        (route.stops || []).forEach(s => {
            let coord = null;
            if (s.coordinates) coord = [s.coordinates.lat, s.coordinates.lng];
            else if (s.refs && Array.isArray(s.refs.sub_spots)) {
                for (const ss of s.refs.sub_spots) {
                    const sub = (subSpots || []).find(x => x.slug === ss);
                    if (sub && sub.coordinates) { coord = [sub.coordinates.lat, sub.coordinates.lng]; break; }
                }
            }
            if (coord) points.push({ coord, time: s.time, activity: s.activity });
        });
        if (!points.length) { el.style.display = 'none'; return null; }

        const map = L.map(el, { scrollWheelZoom: false });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 18, attribution: '© OpenStreetMap'
        }).addTo(map);

        const bounds = [];
        points.forEach((p, i) => {
            const icon = L.divIcon({
                className: 'route-num-marker-wrap',
                html: `<div class="route-num-marker">${i + 1}</div>`,
                iconSize: [26, 26], iconAnchor: [13, 13]
            });
            L.marker(p.coord, { icon }).addTo(map)
                .bindPopup(`<strong>${escapeHtml(p.time || '')}</strong><br>${escapeHtml(p.activity || '')}`);
            bounds.push(p.coord);
        });
        if (points.length >= 2) {
            L.polyline(points.map(p => p.coord), {
                color: '#1e3a5f', weight: 3, opacity: 0.65, dashArray: '5,8'
            }).addTo(map);
        }
        map.fitBounds(bounds, { padding: [30, 30] });
        return map;
    }

    function renderSampleRoutes(routes) {
        const c = el('sample-routes');
        if (!c || !hasAny(routes)) { hideSection(c); return; }
        const subSpots = (document._info && document._info.sub_spots) || [];
        const restaurants = (document._info && document._info.food && document._info.food.restaurants) || [];

        c.className = 'sample-routes';
        const tabs = routes.map((r, i) =>
            `<div class="route-tab${i === 0 ? ' active' : ''}" data-idx="${i}">${escapeHtml(r.name)}</div>`
        ).join('');
        const bodies = routes.map((r, i) => {
            const chips = [];
            if (r.duration) chips.push(`<span class="chip">⏱ ${escapeHtml(r.duration)}</span>`);
            if (r.style) chips.push(`<span class="chip">🎯 ${escapeHtml(r.style)}</span>`);
            if (r.stops) chips.push(`<span class="chip">📍 ${r.stops.length} 個節點</span>`);
            return `<div class="route-body" data-idx="${i}" ${i === 0 ? '' : 'style="display:none;"'}>
                ${chips.length ? `<div class="route-hero">${chips.join('')}</div>` : ''}
                <div class="route-mini-map" id="route-map-${i}"></div>
                <div class="visual-timeline">
                    ${(r.stops || []).map(s => renderTimelineNode(s, subSpots, restaurants)).join('')}
                </div>
            </div>`;
        }).join('');
        c.innerHTML = `<div class="route-tabs">${tabs}</div>${bodies}`;

        const routeMaps = {};
        routes.forEach((r, i) => {
            routeMaps[i] = renderRouteMiniMap(r, subSpots, `route-map-${i}`);
        });

        c.querySelectorAll('.route-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                c.querySelectorAll('.route-tab').forEach(t => t.classList.toggle('active', t === tab));
                c.querySelectorAll('.route-body').forEach(b => {
                    b.style.display = b.dataset.idx === tab.dataset.idx ? '' : 'none';
                });
                const activeMap = routeMaps[tab.dataset.idx];
                if (activeMap) setTimeout(() => activeMap.invalidateSize(), 0);
            });
        });
    }

    // Refs chip 點擊 → 目標卡片短暫高亮
    function attachRefsHighlight() {
        document.addEventListener('click', (e) => {
            const chip = e.target.closest('.ref-chip');
            if (!chip) return;
            const href = chip.getAttribute('href');
            if (!href || !href.startsWith('#')) return;
            const target = document.querySelector(href);
            if (!target) return;
            target.classList.remove('highlight-flash');
            void target.offsetWidth;
            target.classList.add('highlight-flash');
            setTimeout(() => target.classList.remove('highlight-flash'), 2100);
        });
    }

    // ---------- Pikmin postcards ----------
    function renderPikminPostcards(pk, subSpots) {
        const c = el('pikmin-postcards');
        if (!c) return;
        if (!pk || !hasAny(pk.images)) { hideSection(c); return; }

        const statusMap = {
            'confirmed': { text: '✅ 已確認官方活動', className: 'tag-pikmin' },
            'unconfirmed-official': { text: '⚠️ 未確認官方活動(以下為玩家造訪可能取得的地標明信片)', className: 'tag' },
            'location-based-only': { text: '📍 僅地標明信片', className: 'tag' }
        };
        const status = statusMap[pk.status] || { text: pk.status || '', className: 'tag' };
        const spotLinks = (pk.recommended_spots_slugs || []).map(sl => {
            const sub = (subSpots || []).find(s => s.slug === sl);
            const label = sub ? sub.name_zh : sl;
            return sub ? `<a href="#sub-${escapeHtml(sl)}" class="tag tag-pikmin">${escapeHtml(label)}</a>` : `<span class="tag">${escapeHtml(label)}</span>`;
        }).join(' ');

        c.innerHTML = `
            <div class="card" style="margin-bottom:16px;">
                <p><span class="${status.className}" style="padding:4px 12px;">${escapeHtml(status.text)}</span></p>
                ${pk.notes ? `<p class="muted">${escapeHtml(pk.notes)}</p>` : ''}
                ${spotLinks ? `<div style="margin-top:10px;"><strong>建議機位:</strong><br>${spotLinks}</div>` : ''}
            </div>
            <div class="postcard-grid">${pk.images.map(img => `
                <figure data-lightbox-src="${escapeHtml(img.file)}">
                    <img src="${escapeHtml(img.file)}" alt="${escapeHtml(img.caption || '')}" loading="lazy">
                    <figcaption>${escapeHtml(img.caption || '')}</figcaption>
                </figure>`).join('')}
            </div>
        `;
    }

    // ---------- Practical notes(tile grid) ----------
    function renderPracticalNotes(pn) {
        const c = el('practical-notes');
        if (!c || !hasAny(pn)) { hideSection(c); return; }
        const tiles = [];
        if (hasAny(pn.peak_seasons)) {
            tiles.push(`<div class="practical-tile peak">
                <h4><span class="icon">📅</span>旺季擁擠時段</h4>
                <ul>${pn.peak_seasons.map(s => `<li>${escapeHtml(s)}</li>`).join('')}</ul>
                ${pn.peak_hour_note ? `<p class="muted" style="margin-top:8px;">${escapeHtml(pn.peak_hour_note)}</p>` : ''}
            </div>`);
        }
        if (pn.payment) {
            tiles.push(`<div class="practical-tile pay">
                <h4><span class="icon">💴</span>付款 / 貨幣</h4>
                <p>${escapeHtml(pn.payment)}</p>
            </div>`);
        }
        if (pn.wifi) {
            tiles.push(`<div class="practical-tile wifi">
                <h4><span class="icon">📶</span>Wi-Fi / 網路</h4>
                <p>${escapeHtml(pn.wifi)}</p>
            </div>`);
        }
        if (pn.weather_clothing) {
            tiles.push(`<div class="practical-tile weather">
                <h4><span class="icon">🌡️</span>天氣 / 服裝</h4>
                <p>${escapeHtml(pn.weather_clothing)}</p>
            </div>`);
        }
        if (hasAny(pn.misc)) {
            tiles.push(`<div class="practical-tile misc">
                <h4><span class="icon">💡</span>其他實用</h4>
                <ul>${pn.misc.map(m => `<li>${escapeHtml(m)}</li>`).join('')}</ul>
            </div>`);
        }
        c.innerHTML = `<div class="practical-grid">${tiles.join('')}</div>`;
    }

    // ---------- Sources & verification ----------
    function renderSources(meta) {
        const c = el('sources');
        if (!c || !meta || !hasAny(meta.sources)) { hideSection(c); return; }
        const parts = [
            `<div class="sources-header">參考來源(${meta.sources.length})</div>`,
            `<div class="sources-grid">${meta.sources.map(s => `<div>· <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener">${escapeHtml(s.name)}</a></div>`).join('')}</div>`
        ];
        if (hasAny(meta.verification_pending)) {
            parts.push(`<div class="verification-pending">
                <strong>⚠️ 待驗證資訊(${meta.verification_pending.length} 項)</strong>
                <ol>${meta.verification_pending.map(v => `<li>${escapeHtml(v)}</li>`).join('')}</ol>
            </div>`);
        }
        if (meta.compiled_date) {
            parts.push(`<p class="muted" style="margin-top:12px;font-size:0.85rem;">📅 情報整理日期:${escapeHtml(meta.compiled_date)}${meta.research_source ? ` · <a href="${escapeHtml(meta.research_source)}" target="_blank">查看原始情報稿</a>` : ''}</p>`);
        }
        c.innerHTML = parts.join('');
    }

    // ---------- Notes for planners ----------
    function renderNotesForPlanners(txt) {
        const c = el('notes-for-planners');
        if (!c) return;
        if (!txt) { c.style.display = 'none'; return; }
        const body = c.querySelector('.foldable-body') || c;
        const p = body.querySelector('p') || body;
        p.textContent = txt;
    }

    // ---------- Leaflet 全區地圖(給趟次用) ----------
    async function renderMap(spotList, basePath, opts) {
        opts = opts || {};
        const el = document.getElementById('map');
        if (!el || typeof L === 'undefined') return;

        const map = L.map(el);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19, attribution: '© OpenStreetMap'
        }).addTo(map);

        const bounds = [];
        for (const slug of spotList) {
            try {
                const res = await fetch(`${basePath}/${slug}/info.json`);
                const info = await res.json();
                if (!info.coordinates) continue;
                const { lat, lng } = info.coordinates;
                const hasPikmin = info.pikmin_postcards && info.pikmin_postcards.images && info.pikmin_postcards.images.length > 0;
                const marker = L.marker([lat, lng], hasPikmin ? { icon: pikminIcon() } : {}).addTo(map);
                const spotUrl = `${basePath}/${slug}/index.html`;
                const popup = `
                    <h4>${escapeHtml(info.name_zh || slug)}</h4>
                    <p>${escapeHtml(info.description_short || '')}</p>
                    ${hasPikmin ? `<p><span class="tag tag-pikmin">🟢 明信片 ${info.pikmin_postcards.images.length}</span></p>` : ''}
                    <p><a href="${spotUrl}">前往景點頁 →</a></p>`;
                marker.bindPopup(popup);
                bounds.push([lat, lng]);
            } catch (err) { console.warn(`載入景點 ${slug} 失敗:`, err); }
        }
        if (bounds.length > 0) {
            map.fitBounds(bounds, { padding: [40, 40] });
        } else {
            if (!opts.defaultCenter) console.warn('renderMap: 未帶入 defaultCenter,退回日本中心點');
            map.setView(opts.defaultCenter || [36.0, 138.0], opts.defaultZoom || 6);
        }
    }
    function pikminIcon(n) {
        return L.divIcon({
            className: 'pikmin-marker',
            html: `<div style="width:26px;height:26px;background:#4a7c3a;border:3px solid white;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,0.3);color:white;font-size:0.72rem;font-weight:700;display:flex;align-items:center;justify-content:center;">${n || ''}</div>`,
            iconSize: [26, 26], iconAnchor: [13, 13]
        });
    }
    function numberIcon(n) {
        return L.divIcon({
            className: 'num-marker',
            html: `<div style="width:26px;height:26px;background:#1e3a5f;border:3px solid white;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,0.3);color:white;font-size:0.72rem;font-weight:700;display:flex;align-items:center;justify-content:center;">${n || ''}</div>`,
            iconSize: [26, 26], iconAnchor: [13, 13]
        });
    }

    // ---------- Lightbox ----------
    function setupLightbox() {
        let box = document.getElementById('lightbox');
        if (!box) {
            box = document.createElement('div');
            box.id = 'lightbox'; box.className = 'lightbox hidden';
            box.innerHTML = '<img alt="">';
            document.body.appendChild(box);
        }
        const img = box.querySelector('img');
        document.addEventListener('click', (e) => {
            const fig = e.target.closest('[data-lightbox-src]');
            if (fig) {
                img.src = fig.dataset.lightboxSrc;
                box.classList.remove('hidden');
                return;
            }
            if (e.target === box || e.target === img) {
                box.classList.add('hidden'); img.src = '';
            }
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') { box.classList.add('hidden'); img.src = ''; }
        });
    }

    // ---------- init ----------
    function init() {
        renderNav();
        setupLightbox();
        attachRefsHighlight();
        attachSubSpotDetailHandler();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();

    window.TripPlanner = { renderNav, renderQuickNav, hydrateSpot, renderMap, setupLightbox };
})();
