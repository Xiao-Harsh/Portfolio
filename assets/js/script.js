document.addEventListener('DOMContentLoaded', () => {
    window.addEventListener('load', () => document.body.classList.remove('preload'), { once: true });
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    // Common DOM Elements
    const sections = document.querySelectorAll('main > section[id]');
    const navLinks = document.querySelectorAll('nav a');
    const homeLink = document.querySelector('nav a[href="#home"]');
    homeLink.addEventListener('click', () => homeLink.classList.add('home-selected'));
    const siteHeader = document.querySelector('header');

    // 1. Custom Cursor Logic (Optimized for idle CPU and GPU acceleration)
    const cursor = document.querySelector('.cursor');
    const follower = document.querySelector('.cursor-follower');

    const cursorQuery = matchMedia('(pointer: fine) and (min-width: 601px) and (prefers-reduced-motion: no-preference)');
    function setupCursor() {
        const listeners = new AbortController();
        const options = { passive: true, signal: listeners.signal };
        const interactive = 'a, button, input, textarea, .availability-badge, .skill-item';
        let posX = 0, posY = 0;
        let mouseX = 0, mouseY = 0;
        let isRunning = false;
        let rafId = null;

        // GPU-accelerated follower animation using requestAnimationFrame
        const updateCursor = () => {
            const dx = mouseX - posX;
            const dy = mouseY - posY;

            // Linear interpolation for smooth trailing
            posX += dx * 0.15;
            posY += dy * 0.15;

            // Use transform: translate3d for GPU acceleration (avoids layout thrashing)
            if (follower) follower.style.transform = `translate3d(${posX}px, ${posY}px, 0) translate(-50%, -50%)`;
            if (cursor) cursor.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;

            // Sleep the animation loop when follower has settled
            if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) {
                posX = mouseX;
                posY = mouseY;
                isRunning = false;
                return;
            }

            rafId = requestAnimationFrame(updateCursor);
        };

        const startCursorLoop = () => {
            if (!isRunning && !document.hidden) {
                isRunning = true;
                rafId = requestAnimationFrame(updateCursor);
            }
        };

        let firstMove = true;
        document.addEventListener('mousemove', (e) => {
            mouseX = e.clientX;
            mouseY = e.clientY;

            if (firstMove) {
                posX = mouseX;
                posY = mouseY;
                firstMove = false;
                document.body.classList.add('has-custom-cursor');
            }

            startCursorLoop();
        }, options);

        function hideCursor() {
            cancelAnimationFrame(rafId);
            firstMove = true;
            isRunning = false;
            document.body.classList.remove('has-custom-cursor', 'cursor-hover');
        }
        document.addEventListener('mouseleave', hideCursor, options);
        document.addEventListener('visibilitychange', hideCursor, options);
        document.addEventListener('mouseover', event => {
            document.body.classList.toggle('cursor-hover', !!event.target.closest(interactive));
        }, options);
        return () => {
            listeners.abort();
            hideCursor();
        };
    }

    let stopCursor;
    function syncCursor() {
        stopCursor?.();
        stopCursor = cursorQuery.matches && cursor && follower ? setupCursor() : null;
    }
    syncCursor();
    cursorQuery.addEventListener('change', syncCursor);

    // Scroll reveals
    const revealElements = document.querySelectorAll('.reveal');

    const revealObserver = window.IntersectionObserver && new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('active');
                observer.unobserve(entry.target);
            }
        });
    }, {
        root: null,
        threshold: 0.05, // Trigger when 5% visible
        rootMargin: "0px 0px -50px 0px" // Offset a bit to reveal cleanly
    });

    // Only animate sections that enter the viewport after initial scroll restoration.
    window.addEventListener('pageshow', () => {
        if (!revealObserver || reducedMotion.matches) return;
        const visible = [...revealElements].filter(el => {
            const rect = el.getBoundingClientRect();
            return rect.bottom > 0 && rect.top < innerHeight;
        });
        visible.forEach(el => el.classList.add('active'));
        document.body.classList.add('revealing');
        revealElements.forEach(el => {
            if (!el.classList.contains('active')) revealObserver.observe(el);
        });
    }, { once: true });

    // Scroll directly so ordinary navbar clicks never put a fragment in the address bar.
    siteHeader.addEventListener('click', event => {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
            event.shiftKey || event.altKey) return;
        const link = event.target.closest('a[href^="#"]');
        if (!link) return;
        const section = document.getElementById(link.hash.slice(1));
        if (!section) return;
        event.preventDefault();
        const fromMenu = navMenu.classList.contains('open');
        setMenu(false);
        if (fromMenu || event.detail === 0) {
            section.tabIndex = -1;
            section.focus({ preventScroll: true });
        }
        section.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    });

    // Still accept incoming section links and the native keyboard skip link.
    function cleanSectionUrl() {
        const target = document.getElementById(location.hash.slice(1));
        if (target?.matches('main, main > section')) {
            history.replaceState(history.state, '', location.pathname + location.search);
        }
    }
    window.addEventListener('hashchange', cleanSectionUrl);
    window.addEventListener('pageshow', cleanSectionUrl);
    // The inline bootstrap already applied the saved theme before first paint.
    const themeToggleBtn = document.querySelector('.theme-toggle');
    function labelTheme() {
        themeToggleBtn.setAttribute('aria-label', document.body.classList.contains('dark-mode')
            ? 'Switch to light mode' : 'Switch to dark mode');
    }
    labelTheme();
    themeToggleBtn.addEventListener('click', () => {
        const dark = document.body.classList.toggle('dark-mode');
        labelTheme();
        try {
            localStorage.setItem('theme', dark ? 'dark' : 'light');
        } catch { /* Storage may be disabled. */ }
    });

    const menuToggleBtn = document.querySelector('.menu-toggle');
    const navMenu = document.getElementById('nav-list');
    function setMenu(open) {
        if (navMenu.classList.contains('open') === open) return;
        menuToggleBtn.classList.toggle('active', open);
        menuToggleBtn.setAttribute('aria-expanded', String(open));
        navMenu.classList.toggle('open', open);
        document.body.style.overflow = open ? 'hidden' : '';
        if (open) navLinks[0].focus({ preventScroll: true });
    }
    menuToggleBtn.addEventListener('click', () => setMenu(!navMenu.classList.contains('open')));
    document.addEventListener('click', event => {
        if (!menuToggleBtn.contains(event.target) &&
            (!navMenu.contains(event.target) || event.target.closest('a'))) setMenu(false);
    });
    document.addEventListener('keydown', event => {
        if (!navMenu.classList.contains('open')) return;
        if (event.key === 'Tab') {
            const items = [...navLinks, menuToggleBtn];
            const index = items.indexOf(document.activeElement);
            event.preventDefault();
            items[(index + (event.shiftKey ? -1 : 1) + items.length) % items.length].focus();
        }
        if (event.key === 'Escape') {
            setMenu(false);
            menuToggleBtn.focus();
        }
    });
    const mobileMenu = matchMedia('(max-width: 900px)');
    mobileMenu.addEventListener('change', () => {
        const focusInMenu = navMenu.contains(document.activeElement);
        const onToggle = document.activeElement === menuToggleBtn;
        setMenu(false);
        if (mobileMenu.matches && focusInMenu) menuToggleBtn.focus();
        if (!mobileMenu.matches && onToggle) homeLink.focus();
    });

    // Keep the active link in sync with scrolling.
    let isScrollTicking = false;

    let lastSection;
    const updateActiveNav = () => {
        isScrollTicking = false;
        const headerHeight = siteHeader.offsetHeight;
        const scrollY = window.pageYOffset || document.documentElement.scrollTop;
        const scrollPosition = scrollY + headerHeight + 50;
        const docHeight = document.documentElement.scrollHeight;
        const winHeight = window.innerHeight;
        const isNearBottom = (winHeight + scrollY) >= (docHeight - 100);

        let currentSectionId = '';

        if (isNearBottom) {
            currentSectionId = 'contact';
        } else if (scrollY < 100) {
            currentSectionId = 'home';
        } else {
            sections.forEach(section => {
                const top = section.offsetTop;
                const height = section.offsetHeight;
                if (scrollPosition >= top && scrollPosition < top + height) {
                    currentSectionId = section.getAttribute('id');
                }
            });
        }

        if (lastSection === currentSectionId) return;
        lastSection = currentSectionId;
        if (currentSectionId && currentSectionId !== 'home') homeLink.classList.add('home-selected');
        for (const link of navLinks) {
            const active = link.hash === '#' + currentSectionId;
            link.classList.toggle('active', active);
            if (active === link.hasAttribute('aria-current')) continue;
            if (active) link.setAttribute('aria-current', 'location');
            else link.removeAttribute('aria-current');
        }
    };

    const onScroll = () => {
        if (!isScrollTicking) {
            isScrollTicking = true;
            requestAnimationFrame(updateActiveNav);
        }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('pageshow', onScroll);
    onScroll();

    // Skills filtering
    const filterPills = document.querySelectorAll('.filter-pill');
    const skillItems = document.querySelectorAll('.skill-item');

    filterPills.forEach(pill => {
        pill.addEventListener('click', () => {
            const category = pill.dataset.category;
            filterPills.forEach(button => {
                button.classList.toggle('active', button === pill);
                button.setAttribute('aria-pressed', String(button === pill));
            });
            skillItems.forEach(item => {
                item.classList.toggle('hidden', category !== 'all' && item.dataset.category !== category);
            });
        });
    });

    // Expose the same tooltip information to keyboard and screen reader users.
    skillItems.forEach(item => {
        item.tabIndex = 0;
        const positionTooltip = () => {
            const rect = item.getBoundingClientRect();
            const center = rect.left + rect.width / 2;
            const edge = Math.min(160, innerWidth / 2);
            const shift = Math.max(edge, Math.min(center, innerWidth - edge)) - center;
            item.style.setProperty('--tip-shift', shift + 'px');
            item.classList.remove('dismissed');
        };
        item.addEventListener('pointerenter', positionTooltip);
        item.addEventListener('focus', positionTooltip);
        item.addEventListener('keydown', event => {
            if (event.key === 'Escape') item.classList.add('dismissed');
        });
        item.setAttribute('role', 'group');
        item.setAttribute('aria-label', item.textContent.trim());
        item.setAttribute('aria-description', item.dataset.tooltip);
    });

    // Project details
    const projectData = {
        traject: {
            image: "traject.webp?v=6",
            preview: "Traject diagram showing Telegram, Discord and Threads feeding into a narrative analysis report",
            category: "Featured project · Social analytics",
            subtitle: "One trend, many viewpoints",
            description: "Two posts can discuss the same event and disagree about what it means. Traject groups related posts, then separates the viewpoints within each trend so an analyst can follow how the conversation changes.",
            tech: ["Python", "FastAPI", "MiniLM", "HDBSCAN", "React", "Parquet"],
            githubLink: "https://github.com/Xiao-Harsh/Traject",
            detail: "Telegram dataset · Project snapshot",
            sample: `<dl class="project-measures">
                <div><dt>Posts</dt><dd>10,444+</dd></div>
                <div><dt>Trends</dt><dd>331</dd></div>
                <div><dt>Narratives</dt><dd>712</dd></div>
            </dl>`,
            sections: [
                {
                    title: "What belongs together?",
                    content: "A shared message format lets the pipeline compare posts from Telegram, Discord and Threads. MiniLM represents similar meanings as nearby points. HDBSCAN groups those points into topics, even when the wording differs."
                },
                {
                    title: "Why did a trend move up?",
                    content: "The console breaks a priority score into factors such as spread and observed reach. Analysts can trace a ranking back to the messages behind it and inspect how distinct viewpoints developed over time."
                },
                {
                    title: "What might surface next?",
                    content: "Traject compares snapshots to spot recurring and changing conversations. It tests forecasts against later observations, keeping the evidence available at prediction time separate from what happened afterward."
                }
            ]
        },
        xiwat: {
            image: "xiwat.webp?v=2",
            preview: "Xiwat storefront mockup with a luxury watch collection, featured timepieces and wishlist controls",
            category: "E-commerce · Watch storefront",
            subtitle: "A closer look at the dial",
            description: "Xiwat lets shoppers inspect a watch without losing their place in the collection. Filter the catalog, open a quick view, then save a favorite or add it to the bag.",
            tech: ["React", "Context API", "Tailwind CSS", "Framer Motion", "Vite"],
            liveLink: "https://xiwat.vercel.app/",
            githubLink: "https://github.com/Xiao-Harsh/Xiwat",
            detail: "From the collection",
            sample: `<dl class="project-measures catalog-sample">
                <div><dt>Noir Chrono</dt><dd>₹12,999</dd></div>
                <div><dt>Argent Silver</dt><dd>₹9,999</dd></div>
                <div><dt>Gilded Era</dt><dd>₹15,499</dd></div>
            </dl>`,
            sections: [
                {
                    title: "Browse without starting over",
                    content: "Search, category filters and sorting narrow the collection. Quick view keeps the product grid in place while a shopper checks the details of an individual watch."
                },
                {
                    title: "A bag that survives a refresh",
                    content: "React Context keeps the bag and its summary in sync. Local storage restores the selection when the shopper returns. A separate wishlist holds pieces they are still considering."
                },
                {
                    title: "A checkout rehearsal",
                    content: "The multi-step checkout simulates a purchase without charging a card. A separate admin dashboard gives the store an inventory view."
                }
            ]
        },
        retrokey: {
            image: "retrokey.webp",
            preview: "Three lavender keycaps spelling KEY reflected in a mirror",
            category: "Desktop game · Mirror typing",
            subtitle: "Read forward. Type backward.",
            description: "RetroKey asks you to reverse each word before you type it. The game tracks speed and accuracy as you play, with a choice of fixed or adaptive difficulty.",
            tech: ["Java 17", "Swing", "JDBC", "MySQL", "Servlets", "JSP"],
            githubLink: "https://github.com/Xiao-Harsh/RetroKey",
            detail: "Try a round",
            sample: `<div class="typing-sample">
                <label for="mirror-word">Type <strong>RETRO</strong> backward</label>
                <input id="mirror-word" maxlength="5" autocomplete="off" spellcheck="false"
                    autocapitalize="characters" placeholder="5 letters" aria-describedby="mirror-result">
                <output id="mirror-result" for="mirror-word" aria-live="polite"></output>
            </div>`,
            sections: [
                {
                    title: "One rule, three levels",
                    content: "The engine reverses the target word and checks the answer without regard to case. Each difficulty has its own scoring strategy, so the same input rule works across all three levels."
                },
                {
                    title: "A game with two interfaces",
                    content: "The desktop game runs in Swing with Cyberpunk, Vaporwave and Matrix themes. A separate web console lets administrators edit the word bank and review results, with both interfaces using MySQL."
                },
                {
                    title: "Project credits",
                    content: "Built by Manish Kumar and Harsh Kumar."
                }
            ]
        },
        sonexa: {
            image: "sonexa.webp",
            preview: "Translucent coral vinyl emerging from a sleeve embossed with a waveform",
            category: "Music streaming · Audius",
            subtitle: "Keep the queue playing",
            description: "Start a track, search for another artist, then rearrange a playlist. Sonexa keeps the player mounted as you move between pages, so the next song stays in reach.",
            tech: ["React 19", "TypeScript", "Zustand", "Spring Boot", "Redis", "MySQL"],
            liveLink: "https://sonexamusic.vercel.app/",
            githubLink: "https://github.com/Xiao-Harsh/Sonexa",
            detail: "How long Sonexa caches each result",
            sample: `<dl class="cache-sample">
                <div><dt>Search</dt><dd><meter value="10" max="60" aria-label="Search cache in minutes"></meter>10 min</dd></div>
                <div><dt>Trending</dt><dd><meter value="15" max="60" aria-label="Trending cache in minutes"></meter>15 min</dd></div>
                <div><dt>Track details</dt><dd><meter value="60" max="60" aria-label="Track cache in minutes"></meter>60 min</dd></div>
            </dl>`,
            sections: [
                {
                    title: "One player across the library",
                    content: "Zustand connects the queue, the expanded player and media controls. Listeners can revisit recent tracks, save favorites and reorder songs in a playlist without leaving the current session."
                },
                {
                    title: "When a discovery server goes quiet",
                    content: "The Spring Boot service refreshes its pool of Audius discovery servers every 30 minutes. If one server fails, the service tries another. If Redis is unavailable, it can still query Audius directly."
                }
            ]
        },
        aangan: {
            image: "aangan.webp",
            preview: "Sunlit arches and palm trees framing a courtyard pool in Goa",
            category: "Aangan & Co. · Residential real estate",
            subtitle: "A courtyard in Goa",
            description: "Start with a city and a budget. Aangan lets you explore homes across India, save a shortlist and estimate monthly payments before planning a visit.",
            tech: ["HTML5", "CSS3", "JavaScript", "localStorage"],
            liveLink: "https://aangan-co.vercel.app/",
            githubLink: "https://github.com/Xiao-Harsh/Aangan",
            detail: "Assagao Palm Courtyard Villa · Goa",
            sample: `<dl class="project-measures">
                <div><dt>Asking price</dt><dd>₹12.5 Cr</dd></div>
                <div><dt>Bedrooms</dt><dd>4</dd></div>
                <div><dt>Floor area</dt><dd>3,640 sq ft</dd></div>
            </dl>`,
            sections: [
                {
                    title: "What would it cost each month?",
                    content: "The loan calculator sits alongside the listing. Adjust the down payment, interest rate and loan term to see how each choice changes the monthly instalment."
                },
                {
                    title: "Listing a home",
                    content: "Owners can preview a listing as they fill in the details. The demo stores new listings and saved homes in the browser so they remain available on the next visit."
                }
            ]
        }
    };

    const projectModal = document.getElementById('project-modal');
    const projectPage = projectModal.querySelector('.project-modal-box');
    const projectTint = projectPage.querySelector('.project-tint');
    const projectBody = projectModal.querySelector('.project-modal-body');
    const projectContent = projectBody.querySelector('.project-content');
    const projectTitle = document.getElementById('project-modal-title');
    const closeProject = projectModal.querySelector('.close-project-modal');
    const projectTabs = [...document.querySelectorAll('.project-details-btn')];
    const cover = document.querySelector('.folder-cover');
    const background = document.querySelectorAll('body > header, body > main, .skip-link');
    let trigger, currentIndex;
    const folderAnimations = [];
    let closing = false;

    // All markup comes from the bundled project catalog. Keep visitor input in textContent.
    function renderProject(index) {
        currentIndex = (index + projectTabs.length) % projectTabs.length;
        const tab = projectTabs[currentIndex];
        const data = projectData[tab.dataset.project];
        projectModal.dataset.project = tab.dataset.project;
        projectTitle.textContent = tab.textContent.trim();
        const link = (url, label) => url ? `
            <a href="${url}" target="_blank" rel="noopener noreferrer" class="contact-btn">
                ${label} <span aria-hidden="true">↗</span>
            </a>` : '';

        projectContent.innerHTML = `
            <div class="project-overview">
                <a class="project-preview" href="${data.liveLink || data.githubLink}" target="_blank" rel="noopener noreferrer">
                    <img src="assets/images/${data.image}" width="1448" height="1086"
                         alt="${data.preview}" decoding="async">
                </a>
                <div>
                    <p class="project-category">${data.category}</p>
                    <h3>${data.subtitle}</h3>
                    <p class="project-modal-text">${data.description}</p>
                    <div class="project-tech-tags">
                        ${data.tech.map(t => `<span class="tech-pill">${t}</span>`).join('')}
                    </div>
                    <div class="project-modal-links">
                        ${link(data.liveLink, 'View Live')}
                        ${link(data.githubLink, 'Source Code')}
                    </div>
                </div>
            </div>
            <section class="project-sample">
                <h3>${data.detail}</h3>
                ${data.sample}
            </section>
            ${data.sections.map(section => `
                <div class="project-modal-section">
                    <h3 class="project-modal-section-title">${section.title}</h3>
                    <p class="project-modal-text">${section.content}</p>
                </div>`).join('')}
        `;
        projectBody.scrollTop = 0;
    }

    projectContent.addEventListener('input', event => {
        if (event.target.id !== 'mirror-word') return;
        const value = event.target.value.toUpperCase();
        const answer = 'ORTER';
        document.getElementById('mirror-result').textContent = !value ? ''
            : value === answer ? 'Correct!' : answer.startsWith(value) ? 'Keep going' : 'Try again';
    });

    // Use one timeline for the lift, the handoff to the full page and the return.
    // Re-measure on close so navigation and viewport changes land in the right slot.
    function animateFolder(tab, returning = false) {
        const sheet = tab.parentElement;
        const pocket = sheet.parentElement.getBoundingClientRect();
        const source = sheet.getBoundingClientRect();
        const target = projectPage.getBoundingClientRect();
        const label = tab.getBoundingClientRect();
        const title = projectTitle.getBoundingClientRect();
        const color = getComputedStyle(sheet).color;
        const top = pocket.top + sheet.offsetTop;
        const start = source.top - top;
        const extension = Math.max(0, Math.min(label.height * 1.6, pocket.bottom - top - source.height - 18));
        const height = source.height + extension;
        // Clear the other tabs before bringing the page in front of the cover.
        const clearance = top - siteHeader.getBoundingClientRect().bottom - 8;
        const lift = Math.max(0, Math.min(clearance, height + sheet.offsetTop - 10));
        const side = (label.left + label.width / 2 - source.left) / source.width - .5;
        const tilt = side * 4;
        const scale = source.width / target.width;
        const dx = source.left + source.width / 2 - target.left - target.width / 2;
        const dy = top - lift - target.top;
        const tabX = Math.max(0, Math.min(target.width - title.width,
            (label.left - source.left + label.width / 2) / scale - title.width / 2));
        const crop = Math.max(0, target.height - height / scale);
        const glide = 'cubic-bezier(.32,0,.22,1)';
        const timing = { duration: returning ? 880 : 980, direction: returning ? 'reverse' : 'normal', fill: 'both' };
        const play = (element, frames) => folderAnimations.push(element.animate(frames, timing));

        sheet.style.setProperty('--extension', extension + 'px');
        sheet.classList.add('extracting');
        // Both layers follow the same lift while their labels crossfade.
        const rise = 'cubic-bezier(.32,.06,.44,.74)';
        const coast = 'cubic-bezier(.3,.6,.6,1)';
        const remaining = (lift + start) * .2;
        play(sheet, [
            { transform: `translateY(${start}px) rotate(0deg)`, opacity: 1, easing: rise },
            { transform: `translateY(${remaining - lift}px) rotate(${tilt}deg)`, offset: .27, opacity: 1, easing: coast },
            { transform: `translateY(-${lift}px) rotate(${tilt}deg)`, offset: .39, opacity: 0 },
            { transform: `translateY(-${lift}px) rotate(${tilt}deg)`, opacity: 0 }
        ]);
        play(tab, [
            { opacity: 1, offset: .27 },
            { opacity: 0, offset: .37 },
            { opacity: 0 }
        ]);
        play(cover, [
            { translate: '0 0', easing: 'ease-in-out' },
            { translate: '0 7px', offset: .32, easing: 'ease-in-out' },
            { translate: '0 0', offset: .65 }
        ]);
        play(projectModal.querySelector('.project-backdrop'), [
            { opacity: 0 },
            { opacity: 0, offset: .32, easing: 'ease-in-out' },
            { opacity: 1, offset: .75 }
        ]);

        // Match the paper's size, tab position and color before revealing the details.
        const pickup = (offsetY) => ({
            transform: `translate(${dx}px, ${dy + offsetY}px) rotate(${tilt}deg) scale(${scale})`,
            clipPath: `inset(0 0 ${crop}px 0 round 18px)`
        });
        play(projectPage, [
            { ...pickup(remaining), opacity: 0 },
            { ...pickup(remaining), opacity: 0, offset: .27, easing: coast },
            { ...pickup(0), opacity: 1, offset: .39, easing: glide },
            { transform: 'none', clipPath: 'inset(-90px round 0px)', opacity: 1 }
        ]);
        const foldedTitle = { transform: `translateX(${tabX}px)`, backgroundColor: color, color: '#13283b' };
        play(projectTitle, [
            foldedTitle,
            { ...foldedTitle, offset: .35, easing: 'cubic-bezier(.38,0,.24,1)' },
            { transform: 'none', backgroundColor: 'var(--paper)', color: 'var(--ink)' }
        ]);
        // Crossfade a solid sheet instead of repainting the entire panel on each frame.
        projectTint.style.backgroundColor = color;
        play(projectTint, [
            { opacity: 1 },
            { opacity: 1, offset: .39, easing: glide },
            { opacity: 0, offset: .84 }
        ]);
        for (const element of [projectContent, projectModal.querySelector('.project-controls')]) {
            play(element, [
                { opacity: 0, transform: 'translateY(10px)' },
                { opacity: 0, transform: 'translateY(10px)', offset: .58, easing: 'ease-in-out' },
                { opacity: 1, transform: 'none' }
            ]);
        }
    }

    function clearFolderMotion() {
        folderAnimations.forEach(animation => {
            animation.onfinish = null;
            animation.cancel();
        });
        folderAnimations.length = 0;
        const sheet = document.querySelector('.project-sheet.extracting');
        if (sheet) {
            sheet.classList.remove('extracting');
            sheet.style.removeProperty('--extension');
        }
    }

    const canAnimate = () => !reducedMotion.matches && typeof projectPage.animate === 'function';
    function startFolderMotion(tab, returning = false) {
        if (!canAnimate()) return;
        try {
            animateFolder(tab, returning);
            return folderAnimations[0];
        } catch (error) {
            clearFolderMotion();
            console.warn('Folder animation unavailable', error);
        }
    }
    reducedMotion.addEventListener('change', () => {
        if (reducedMotion.matches) clearFolderMotion();
    });

    function openProject(button, index) {
        if (trigger || !projectData[button.dataset.project]) return;
        trigger = button;
        trigger.setAttribute('aria-expanded', 'true');
        document.body.style.overflow = 'hidden';
        projectModal.classList.add('active');
        // The scroll region needs a layout box before renderProject resets it.
        renderProject(index);
        const motion = startFolderMotion(button);
        if (motion) {
            motion.onfinish = () => {
                if (!closing) clearFolderMotion();
            };
        }
        closeProject.focus({ preventScroll: true });
        background.forEach(element => element.inert = true);
    }

    async function dismissProject() {
        if (!trigger || closing) return;
        closing = true;
        try {
            let motion = folderAnimations[0];
            const tab = projectTabs[currentIndex];
            if (!motion || motion.playState === 'finished' || !tab.closest('.extracting')) {
                clearFolderMotion();
                motion = startFolderMotion(tab, true);
            } else if (motion.currentTime > 0) {
                folderAnimations.forEach(animation => animation.reverse());
            } else {
                motion = null;
            }
            if (motion) await motion.finished;
        } catch (error) {
            // A cancelled animation must never leave the page inert.
            if (error.name !== 'AbortError') console.warn('Folder close interrupted', error);
        }
        clearFolderMotion();
        projectModal.classList.remove('active');
        projectContent.replaceChildren();
        document.body.style.overflow = '';
        background.forEach(element => element.inert = false);
        trigger.setAttribute('aria-expanded', 'false');
        trigger.focus({ preventScroll: true });
        trigger = null;
        closing = false;
    }

    // Decode on intent so the first reveal doesn't compete with image loading.
    // Keep project covers off the initial page request.
    const previews = new Map();
    function bindProject(button, index) {
        const prepare = () => {
            if (!projectData[button.dataset.project] || previews.has(index) || navigator.connection?.saveData) return;
            const preview = new Image();
            previews.set(index, preview);
            preview.src = 'assets/images/' + projectData[button.dataset.project].image;
            preview.decode?.().catch(() => previews.delete(index));
        };
        button.addEventListener('pointerenter', prepare);
        button.addEventListener('focus', prepare);
        button.addEventListener('click', () => openProject(button, index));
    }
    projectTabs.forEach(bindProject);
    closeProject.addEventListener('click', dismissProject);
    projectModal.addEventListener('click', event => {
        if (event.target === projectModal) dismissProject();
    });
    projectModal.querySelectorAll('[data-step]').forEach(button => {
        button.addEventListener('click', () => {
            if (closing) return;
            const step = Number(button.dataset.step);
            clearFolderMotion();
            renderProject(currentIndex + step);
            if (canAnimate()) {
                projectContent.animate([
                    { opacity: .4, transform: `translateX(${step * 12}px)` },
                    { opacity: 1, transform: 'none' }
                ], { duration: 280, easing: 'ease-out' });
            }
        });
    });
    document.addEventListener('keydown', event => {
        if (trigger && event.key === 'Escape') dismissProject();
    });
    // Both dialogs keep keyboard navigation inside the currently visible controls.
    function trapTab(event, dialog = event.currentTarget) {
        if (event.key !== 'Tab') return;
        const controls = [...dialog.querySelectorAll('button:enabled, a[href], input:enabled, textarea, [tabindex="0"]')]
            .filter(el => el.getClientRects().length);
        const first = controls[0], last = controls[controls.length - 1];
        if (!first || !controls.includes(document.activeElement) || (event.shiftKey ? document.activeElement === first : document.activeElement === last)) {
            event.preventDefault();
            (event.shiftKey ? last : first)?.focus();
        }
    }
    projectModal.addEventListener('keydown', trapTab);

    const contactModal = document.getElementById('contact-modal');
    const contactButton = document.querySelector('.open-contact-btn');
    const closeContactModalBtn = contactModal.querySelector('.close-modal');
    const contactForm = document.getElementById('contact-form');
    const modalHeader = document.getElementById('modal-header');
    const successMessage = document.getElementById('success-message');
    const errorMessage = document.getElementById('form-error');
    const submitBtn = contactForm.querySelector('.submit-btn');
    let closeTimer;
    let submission;
    const fields = contactForm.querySelectorAll('input, textarea');

    function openContactModal(event) {
        event.preventDefault();
        contactModal.querySelector('.modal-box').scrollTop = 0;
        contactForm.style.display = modalHeader.style.display = 'flex';
        successMessage.style.display = 'none';
        errorMessage.hidden = true;
        contactModal.inert = false;
        contactModal.classList.add('active');
        document.body.style.overflow = 'hidden';
        background.forEach(element => element.inert = true);
        closeContactModalBtn.focus();
    }

    function resetSubmission() {
        submission = null;
        contactForm.removeAttribute('aria-busy');
        fields.forEach(field => field.readOnly = false);
        submitBtn.disabled = false;
        submitBtn.textContent = 'Send Message';
    }

    function closeContactModal() {
        clearTimeout(closeTimer);
        submission?.abort();
        resetSubmission();
        contactModal.inert = true;
        contactModal.classList.remove('active');
        document.body.style.overflow = '';
        background.forEach(element => element.inert = false);
        contactButton.focus({ preventScroll: true });
    }

    contactButton.addEventListener('click', openContactModal);
    contactButton.addEventListener('keydown', event => {
        if (event.key === ' ') openContactModal(event);
    });
    closeContactModalBtn.addEventListener('click', closeContactModal);
    contactModal.addEventListener('click', event => {
        if (event.target === contactModal) closeContactModal();
    });
    document.addEventListener('keydown', event => {
        if (!contactModal.classList.contains('active')) return;
        if (event.key === 'Escape') closeContactModal();
        else trapTab(event, contactModal);
    });

    contactForm.addEventListener('submit', async event => {
        event.preventDefault();
        if (submission || !contactModal.classList.contains('active') || contactForm.style.display === 'none') return;
        const formData = Object.fromEntries(new FormData(contactForm));
        for (const [name, value] of Object.entries(formData)) {
            formData[name] = value.trim();
            if (formData[name]) continue;
            errorMessage.textContent = 'Please enter your ' + name + '.';
            errorMessage.hidden = false;
            contactForm.elements.namedItem(name).focus();
            return;
        }
        const request = new AbortController();
        submission = request;
        const timeout = setTimeout(() => request.abort(), 15000);
        contactForm.setAttribute('aria-busy', 'true');
        errorMessage.hidden = true;
        fields.forEach(field => field.readOnly = true);
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending...';
        const accessKey = "082523a5-2427-420c-81a9-599185e5f82c";

        try {
            const response = await fetch('https://api.web3forms.com/submit', {
                method: 'POST',
                signal: request.signal,
                redirect: 'error',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({ access_key: accessKey, ...formData })
            });
            if (!response.ok || !(await response.json()).success) throw new Error('Submission failed');
            if (request !== submission) return;
            contactForm.reset();
            contactForm.style.display = modalHeader.style.display = 'none';
            successMessage.style.display = 'flex';
            successMessage.focus();
            closeTimer = setTimeout(closeContactModal, 2500);
        } catch {
            if (request !== submission) return;
            errorMessage.hidden = false;
            errorMessage.textContent = request.signal.aborted
                ? 'The request timed out. Delivery is unconfirmed. You can email ' + contactButton.textContent.trim() + '.'
                : 'Could not send your message. Please try again or email ' + contactButton.textContent.trim() + '.';
        } finally {
            clearTimeout(timeout);
            if (request === submission) resetSubmission();
        }
    });
    document.body.classList.add('interactive');
});
