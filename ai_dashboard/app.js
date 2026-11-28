/**
 * ZOMATO INTELLIGENCE • BENGALURU RESTAURANT ANALYTICS
 * Core Application Logic, Chart.js Visualizations & Interactive Filtering
 */

(function () {
    'use strict';

    // Verify dataset presence
    if (!window.ZOMATO_DATA) {
        console.error('Zomato dataset is not loaded. Please ensure data.js is included.');
        return;
    }

    const { metrics, charts, filter_options, restaurants } = window.ZOMATO_DATA;

    // State Management
    let state = {
        restaurants: restaurants || [],
        filtered: [...(restaurants || [])],
        currentPage: 1,
        pageSize: 25,
        sortField: null,
        sortOrder: 'asc',
        filters: {
            search: '',
            rating: 'all',
            price: 'all',
            location: 'all',
            cuisine: 'all',
            online: 'all',
            booking: 'all'
        }
    };

    // DOM Elements
    const elements = {
        // Filter Inputs
        searchInput: document.getElementById('searchInput'),
        ratingFilter: document.getElementById('ratingFilter'),
        priceFilter: document.getElementById('priceFilter'),
        locationFilter: document.getElementById('locationFilter'),
        cuisineFilter: document.getElementById('cuisineFilter'),
        onlineFilter: document.getElementById('onlineFilter'),
        bookingFilter: document.getElementById('bookingFilter'),
        resetBtn: document.getElementById('resetBtn'),
        // Summary & Table
        filteredCount: document.getElementById('filteredCount'),
        activeFilterTags: document.getElementById('activeFilterTags'),
        tableBody: document.getElementById('restaurantTableBody'),
        emptyState: document.getElementById('tableEmptyState'),
        // Pagination
        pageSizeSelect: document.getElementById('pageSizeSelect'),
        paginationInfo: document.getElementById('paginationInfo'),
        paginationNav: document.getElementById('paginationNav')
    };

    // =========================================================================
    // 1. CHART.JS CONFIGURATION & THEME
    // =========================================================================
    function setupChartDefaults() {
        if (typeof Chart === 'undefined') return;
        Chart.defaults.color = '#848796';
        Chart.defaults.font.family = "'Plus Jakarta Sans', -apple-system, sans-serif";
        Chart.defaults.font.size = 11;
        Chart.defaults.font.weight = '500';

        Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(14, 16, 23, 0.95)';
        Chart.defaults.plugins.tooltip.titleColor = '#F3E5AB';
        Chart.defaults.plugins.tooltip.titleFont = { size: 12, weight: '700' };
        Chart.defaults.plugins.tooltip.bodyColor = '#F9F9FB';
        Chart.defaults.plugins.tooltip.bodyFont = { size: 11 };
        Chart.defaults.plugins.tooltip.borderColor = 'rgba(212, 175, 55, 0.35)';
        Chart.defaults.plugins.tooltip.borderWidth = 1;
        Chart.defaults.plugins.tooltip.padding = 12;
        Chart.defaults.plugins.tooltip.cornerRadius = 8;
        Chart.defaults.plugins.tooltip.displayColors = true;
        Chart.defaults.plugins.tooltip.boxPadding = 4;

        Chart.defaults.animation.duration = 850;
        Chart.defaults.animation.easing = 'easeOutQuart';
    }

    function initCharts() {
        if (typeof Chart === 'undefined') {
            console.warn('Chart.js CDN is unavailable. Visual charts will be omitted, but all filters and tables remain fully functional.');
            return;
        }
        setupChartDefaults();

        // 1. Rating Distribution Chart
        const ratingCtx = document.getElementById('ratingDistChart');
        if (ratingCtx) {
            const labels = Object.keys(charts.rating_dist);
            const values = Object.values(charts.rating_dist);

            new Chart(ratingCtx, {
                type: 'bar',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Restaurants',
                        data: values,
                        backgroundColor: [
                            'rgba(244, 63, 94, 0.75)',  // Poor
                            'rgba(245, 158, 11, 0.75)', // Average
                            'rgba(212, 175, 55, 0.85)', // Good
                            'rgba(229, 193, 88, 0.9)',  // Very Good
                            'rgba(16, 185, 129, 0.9)',  // Exceptional
                            'rgba(100, 105, 120, 0.6)'  // Unrated
                        ],
                        borderColor: [
                            '#F43F5E',
                            '#F59E0B',
                            '#D4AF37',
                            '#E5C158',
                            '#10B981',
                            '#646978'
                        ],
                        borderWidth: 1,
                        borderRadius: 6,
                        borderSkipped: false
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => ` Outlets: ${ctx.raw.toLocaleString()}`
                            }
                        }
                    },
                    scales: {
                        x: {
                            grid: { display: false },
                            ticks: { color: '#848796', font: { size: 10 } }
                        },
                        y: {
                            beginAtZero: true,
                            grid: { color: 'rgba(255, 255, 255, 0.05)' },
                            ticks: {
                                color: '#848796',
                                callback: (v) => v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v
                            }
                        }
                    }
                }
            });
        }

        // 2. Online Ordering Doughnut Chart
        const onlineCtx = document.getElementById('onlineOrderChart');
        if (onlineCtx) {
            new Chart(onlineCtx, {
                type: 'doughnut',
                data: {
                    labels: ['Online Ordering Available', 'Dine-In Only'],
                    datasets: [{
                        data: [metrics.online_order_yes, metrics.online_order_no],
                        backgroundColor: ['#D4AF37', '#1E2230'],
                        borderColor: ['#F3E5AB', 'rgba(255, 255, 255, 0.08)'],
                        borderWidth: 1.5,
                        hoverOffset: 6
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '70%',
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: {
                                color: '#C4C3CC',
                                padding: 14,
                                usePointStyle: true,
                                pointStyle: 'circle'
                            }
                        },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => {
                                    const total = metrics.online_order_yes + metrics.online_order_no;
                                    const pct = ((ctx.raw / total) * 100).toFixed(1);
                                    return ` ${ctx.label}: ${ctx.raw.toLocaleString()} (${pct}%)`;
                                }
                            }
                        }
                    }
                }
            });
        }

        // 3. Table Booking Doughnut Chart
        const bookingCtx = document.getElementById('tableBookingChart');
        if (bookingCtx) {
            new Chart(bookingCtx, {
                type: 'doughnut',
                data: {
                    labels: ['Reservations Available (Avg 4.14★)', 'No Reservation (Avg 3.62★)'],
                    datasets: [{
                        data: [metrics.book_table_yes, metrics.book_table_no],
                        backgroundColor: ['#10B981', '#1E2230'],
                        borderColor: ['#34D399', 'rgba(255, 255, 255, 0.08)'],
                        borderWidth: 1.5,
                        hoverOffset: 6
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '70%',
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: {
                                color: '#C4C3CC',
                                padding: 14,
                                usePointStyle: true,
                                pointStyle: 'circle'
                            }
                        },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => {
                                    const total = metrics.book_table_yes + metrics.book_table_no;
                                    const pct = ((ctx.raw / total) * 100).toFixed(1);
                                    return ` ${ctx.label}: ${ctx.raw.toLocaleString()} (${pct}%)`;
                                }
                            }
                        }
                    }
                }
            });
        }

        // 4. Top 10 Cuisines Chart (Horizontal Bar)
        const cuisineCtx = document.getElementById('topCuisinesChart');
        if (cuisineCtx) {
            const labels = charts.top_cuisines.map(c => c.cuisine);
            const values = charts.top_cuisines.map(c => c.count);

            new Chart(cuisineCtx, {
                type: 'bar',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Restaurants Offering Cuisine',
                        data: values,
                        backgroundColor: 'rgba(212, 175, 55, 0.85)',
                        hoverBackgroundColor: '#F3E5AB',
                        borderColor: '#D4AF37',
                        borderWidth: 1,
                        borderRadius: 4,
                        barThickness: 14
                    }]
                },
                options: {
                    indexAxis: 'y',
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => ` Total Listings: ${ctx.raw.toLocaleString()}`
                            }
                        }
                    },
                    scales: {
                        x: {
                            beginAtZero: true,
                            grid: { color: 'rgba(255, 255, 255, 0.05)' },
                            ticks: {
                                color: '#848796',
                                callback: (v) => v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v
                            }
                        },
                        y: {
                            grid: { display: false },
                            ticks: { color: '#F9F9FB', font: { size: 10 } }
                        }
                    }
                }
            });
        }

        // 5. Top 10 Locations Chart
        const locationCtx = document.getElementById('topLocationsChart');
        if (locationCtx) {
            const labels = charts.top_locations.map(l => l.location);
            const values = charts.top_locations.map(l => l.count);

            new Chart(locationCtx, {
                type: 'bar',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Restaurant Count',
                        data: values,
                        backgroundColor: [
                            '#AA820A', '#B88E1B', '#C69B2D', '#D4A73E', '#E2B44F',
                            '#E7BC5C', '#ECC569', '#F1CD76', '#F5D684', '#F9DE91'
                        ],
                        borderRadius: 5,
                        borderSkipped: false
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => {
                                    const locInfo = charts.top_locations[ctx.dataIndex];
                                    return [
                                        ` Outlets: ${ctx.raw.toLocaleString()}`,
                                        ` Benchmark Rating: ${locInfo.avg_rating}★`,
                                        ` Average Cost for Two: ₹${locInfo.avg_cost}`
                                    ];
                                }
                            }
                        }
                    },
                    scales: {
                        x: {
                            grid: { display: false },
                            ticks: {
                                color: '#848796',
                                font: { size: 9 },
                                maxRotation: 40,
                                minRotation: 20
                            }
                        },
                        y: {
                            beginAtZero: true,
                            grid: { color: 'rgba(255, 255, 255, 0.05)' },
                            ticks: {
                                color: '#848796',
                                callback: (v) => v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v
                            }
                        }
                    }
                }
            });
        }

        // 6. Price Segment Distribution Chart
        const priceCtx = document.getElementById('priceDistChart');
        if (priceCtx) {
            const labels = Object.keys(charts.price_dist);
            const values = Object.values(charts.price_dist);

            new Chart(priceCtx, {
                type: 'doughnut',
                data: {
                    labels: labels,
                    datasets: [{
                        data: values,
                        backgroundColor: ['#D4AF37', '#10B981', '#3B82F6', '#8B5CF6'],
                        borderColor: '#0E1017',
                        borderWidth: 2,
                        hoverOffset: 6
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '65%',
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: {
                                color: '#C4C3CC',
                                padding: 12,
                                usePointStyle: true,
                                pointStyle: 'circle'
                            }
                        },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => {
                                    const total = values.reduce((a, b) => a + b, 0);
                                    const pct = ((ctx.raw / total) * 100).toFixed(1);
                                    return ` ${ctx.label}: ${ctx.raw.toLocaleString()} (${pct}%)`;
                                }
                            }
                        }
                    }
                }
            });
        }
    }

    // =========================================================================
    // 2. POPULATE FILTER DROPDOWNS
    // =========================================================================
    function populateDropdowns() {
        if (!filter_options) return;

        // Locations
        if (elements.locationFilter && filter_options.locations) {
            elements.locationFilter.innerHTML = '<option value="all">All Neighborhoods (93)</option>';
            filter_options.locations.forEach(loc => {
                const opt = document.createElement('option');
                opt.value = loc;
                opt.textContent = loc;
                elements.locationFilter.appendChild(opt);
            });
        }

        // Cuisines
        if (elements.cuisineFilter && filter_options.cuisines) {
            elements.cuisineFilter.innerHTML = '<option value="all">All Cuisines</option>';
            filter_options.cuisines.forEach(c => {
                const opt = document.createElement('option');
                opt.value = c;
                opt.textContent = c;
                elements.cuisineFilter.appendChild(opt);
            });
        }
    }

    // =========================================================================
    // 3. FILTERING ENGINE & SEARCH
    // =========================================================================
    function applyFilters() {
        const { search, rating, price, location, cuisine, online, booking } = state.filters;
        const searchLower = search.toLowerCase().trim();

        state.filtered = state.restaurants.filter(r => {
            // 1. Text Search (Name, Location, Cuisines, Address)
            if (searchLower) {
                const nameMatch = r.name && r.name.toLowerCase().includes(searchLower);
                const locMatch = r.location && r.location.toLowerCase().includes(searchLower);
                const cuisineMatch = r.cuisines && r.cuisines.toLowerCase().includes(searchLower);
                const addressMatch = r.address && r.address.toLowerCase().includes(searchLower);

                if (!nameMatch && !locMatch && !cuisineMatch && !addressMatch) {
                    return false;
                }
            }

            // 2. Minimum Rating Filter
            if (rating !== 'all') {
                const minRating = parseFloat(rating);
                if (r.rate_num === null || isNaN(r.rate_num) || r.rate_num < minRating) {
                    return false;
                }
            }

            // 3. Price Category Filter
            if (price !== 'all') {
                if (r.price_tier !== price) {
                    return false;
                }
            }

            // 4. Location Filter
            if (location !== 'all') {
                if (r.location !== location) {
                    return false;
                }
            }

            // 5. Cuisine Filter
            if (cuisine !== 'all') {
                if (!r.cuisines || !r.cuisines.toLowerCase().includes(cuisine.toLowerCase())) {
                    return false;
                }
            }

            // 6. Online Order Filter
            if (online === 'yes' && !r.online_order) return false;
            if (online === 'no' && r.online_order) return false;

            // 7. Table Booking Filter
            if (booking === 'yes' && !r.book_table) return false;
            if (booking === 'no' && r.book_table) return false;

            return true;
        });

        // Apply Sorting if active
        if (state.sortField) {
            sortFilteredData();
        }

        state.currentPage = 1;
        updateActiveFilterTags();
        renderTable();
        renderPagination();
    }

    function updateActiveFilterTags() {
        const { search, rating, price, location, cuisine, online, booking } = state.filters;
        const tags = [];

        if (search) tags.push({ label: `Search: "${search}"`, key: 'search' });
        if (rating !== 'all') tags.push({ label: `Rating: ${rating}+ ★`, key: 'rating' });
        if (price !== 'all') tags.push({ label: `Price: ${price}`, key: 'price' });
        if (location !== 'all') tags.push({ label: `Location: ${location}`, key: 'location' });
        if (cuisine !== 'all') tags.push({ label: `Cuisine: ${cuisine}`, key: 'cuisine' });
        if (online !== 'all') tags.push({ label: `Online: ${online === 'yes' ? 'Available' : 'No'}`, key: 'online' });
        if (booking !== 'all') tags.push({ label: `Booking: ${booking === 'yes' ? 'Available' : 'No'}`, key: 'booking' });

        if (elements.filteredCount) {
            elements.filteredCount.textContent = state.filtered.length.toLocaleString();
        }

        if (elements.activeFilterTags) {
            if (tags.length === 0) {
                elements.activeFilterTags.innerHTML = '<span style="color: var(--text-dim); font-size: 0.75rem;">No active filters</span>';
            } else {
                elements.activeFilterTags.innerHTML = tags.map(t => `
                    <span class="active-tag">
                        ${t.label}
                        <button type="button" data-clear-key="${t.key}" style="background:none;border:none;color:var(--gold-bright);cursor:pointer;font-weight:700;margin-left:2px;">&times;</button>
                    </span>
                `).join('');
            }
        }
    }

    function removeSingleFilter(key) {
        if (key === 'search') {
            state.filters.search = '';
            if (elements.searchInput) elements.searchInput.value = '';
        } else if (key === 'rating') {
            state.filters.rating = 'all';
            if (elements.ratingFilter) elements.ratingFilter.value = 'all';
        } else if (key === 'price') {
            state.filters.price = 'all';
            if (elements.priceFilter) elements.priceFilter.value = 'all';
        } else if (key === 'location') {
            state.filters.location = 'all';
            if (elements.locationFilter) elements.locationFilter.value = 'all';
        } else if (key === 'cuisine') {
            state.filters.cuisine = 'all';
            if (elements.cuisineFilter) elements.cuisineFilter.value = 'all';
        } else if (key === 'online') {
            state.filters.online = 'all';
            if (elements.onlineFilter) elements.onlineFilter.value = 'all';
        } else if (key === 'booking') {
            state.filters.booking = 'all';
            if (elements.bookingFilter) elements.bookingFilter.value = 'all';
        }
        applyFilters();
    }

    function resetAllFilters() {
        state.filters = {
            search: '',
            rating: 'all',
            price: 'all',
            location: 'all',
            cuisine: 'all',
            online: 'all',
            booking: 'all'
        };

        if (elements.searchInput) elements.searchInput.value = '';
        if (elements.ratingFilter) elements.ratingFilter.value = 'all';
        if (elements.priceFilter) elements.priceFilter.value = 'all';
        if (elements.locationFilter) elements.locationFilter.value = 'all';
        if (elements.cuisineFilter) elements.cuisineFilter.value = 'all';
        if (elements.onlineFilter) elements.onlineFilter.value = 'all';
        if (elements.bookingFilter) elements.bookingFilter.value = 'all';

        state.sortField = null;
        state.sortOrder = 'asc';
        state.currentPage = 1;

        applyFilters();
    }

    // =========================================================================
    // 4. SORTING
    // =========================================================================
    function sortFilteredData() {
        const { sortField, sortOrder } = state;
        if (!sortField) return;

        state.filtered.sort((a, b) => {
            let valA = a[sortField];
            let valB = b[sortField];

            // Normalize nulls
            if (valA === null || valA === undefined) valA = sortField === 'rate_num' ? -1 : 0;
            if (valB === null || valB === undefined) valB = sortField === 'rate_num' ? -1 : 0;

            if (typeof valA === 'string') {
                return sortOrder === 'asc' 
                    ? valA.localeCompare(valB) 
                    : valB.localeCompare(valA);
            } else {
                return sortOrder === 'asc' ? valA - valB : valB - valA;
            }
        });
    }

    function handleSort(field) {
        if (state.sortField === field) {
            state.sortOrder = state.sortOrder === 'asc' ? 'desc' : 'asc';
        } else {
            state.sortField = field;
            state.sortOrder = (field === 'rate_num' || field === 'votes' || field === 'cost') ? 'desc' : 'asc';
        }

        sortFilteredData();
        renderTable();
    }

    // =========================================================================
    // 5. TABLE RENDERING
    // =========================================================================
    function getRatingBadgeHTML(rate, rateNum) {
        if (rateNum !== null && !isNaN(rateNum)) {
            if (rateNum >= 4.0) {
                return `<span class="rating-pill emerald">★ ${rateNum.toFixed(1)}</span>`;
            } else if (rateNum >= 3.5) {
                return `<span class="rating-pill gold">★ ${rateNum.toFixed(1)}</span>`;
            } else {
                return `<span class="rating-pill neutral">★ ${rateNum.toFixed(1)}</span>`;
            }
        }
        return `<span class="rating-pill new">${rate || 'NEW'}</span>`;
    }

    function renderTable() {
        if (!elements.tableBody) return;

        const total = state.filtered.length;

        if (total === 0) {
            elements.tableBody.innerHTML = '';
            if (elements.emptyState) elements.emptyState.style.display = 'block';
            if (elements.paginationInfo) elements.paginationInfo.textContent = 'No restaurants to display';
            if (elements.paginationNav) elements.paginationNav.innerHTML = '';
            return;
        }

        if (elements.emptyState) elements.emptyState.style.display = 'none';

        const startIndex = (state.currentPage - 1) * state.pageSize;
        const endIndex = Math.min(startIndex + state.pageSize, total);
        const pageRecords = state.filtered.slice(startIndex, endIndex);

        const rowsHTML = pageRecords.map(r => {
            const costFormatted = r.cost > 0 ? `₹${r.cost.toLocaleString()}` : 'N/A';
            const votesFormatted = (r.votes || 0).toLocaleString();
            const ratingBadge = getRatingBadgeHTML(r.rate, r.rate_num);

            const deliveryBadge = r.online_order 
                ? '<span class="service-badge active-delivery" title="Online Order Available">⚡</span>' 
                : '<span class="service-badge inactive" title="Dine-in Only">-</span>';

            const bookingBadge = r.book_table 
                ? '<span class="service-badge active-booking" title="Table Booking Available">🍴</span>' 
                : '<span class="service-badge inactive" title="No Reservation">-</span>';

            const cleanAddress = r.address ? r.address.split(',').slice(0, 2).join(',') : '';

            return `
                <tr>
                    <td>
                        <div class="col-rest-name">
                            <span class="rest-name-primary">${escapeHTML(r.name)}</span>
                            <span class="rest-meta-sub">${escapeHTML(cleanAddress)}</span>
                            <span class="rest-type-pill">${escapeHTML(r.rest_type)}</span>
                        </div>
                    </td>
                    <td>
                        <div class="col-location">${escapeHTML(r.location)}</div>
                    </td>
                    <td>
                        <div class="col-cuisines">${escapeHTML(r.cuisines)}</div>
                    </td>
                    <td>${ratingBadge}</td>
                    <td><span class="col-cost">${costFormatted}</span></td>
                    <td><span class="col-votes">${votesFormatted}</span></td>
                    <td>
                        <div class="service-badges">
                            ${deliveryBadge}
                            ${bookingBadge}
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        elements.tableBody.innerHTML = rowsHTML;

        // Update range text
        if (elements.paginationInfo) {
            elements.paginationInfo.textContent = `Showing ${(startIndex + 1).toLocaleString()}–${endIndex.toLocaleString()} of ${total.toLocaleString()} restaurants`;
        }
    }

    function escapeHTML(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // =========================================================================
    // 6. PAGINATION CONTROLS
    // =========================================================================
    function renderPagination() {
        if (!elements.paginationNav) return;

        const total = state.filtered.length;
        const totalPages = Math.ceil(total / state.pageSize);

        if (totalPages <= 1) {
            elements.paginationNav.innerHTML = '';
            return;
        }

        const current = state.currentPage;
        let navHTML = '';

        // First & Prev buttons
        navHTML += `<button class="page-btn" data-page="1" ${current === 1 ? 'disabled' : ''} title="First Page">«</button>`;
        navHTML += `<button class="page-btn" data-page="${current - 1}" ${current === 1 ? 'disabled' : ''} title="Previous Page">‹</button>`;

        // Page windowing
        const windowSize = 5;
        let startPage = Math.max(1, current - 2);
        let endPage = Math.min(totalPages, startPage + windowSize - 1);

        if (endPage - startPage < windowSize - 1) {
            startPage = Math.max(1, endPage - windowSize + 1);
        }

        if (startPage > 1) {
            navHTML += `<button class="page-btn" data-page="1">1</button>`;
            if (startPage > 2) {
                navHTML += `<span style="color:var(--text-dim);padding:0 4px;">...</span>`;
            }
        }

        for (let p = startPage; p <= endPage; p++) {
            navHTML += `<button class="page-btn ${p === current ? 'active' : ''}" data-page="${p}">${p}</button>`;
        }

        if (endPage < totalPages) {
            if (endPage < totalPages - 1) {
                navHTML += `<span style="color:var(--text-dim);padding:0 4px;">...</span>`;
            }
            navHTML += `<button class="page-btn" data-page="${totalPages}">${totalPages}</button>`;
        }

        // Next & Last buttons
        navHTML += `<button class="page-btn" data-page="${current + 1}" ${current === totalPages ? 'disabled' : ''} title="Next Page">›</button>`;
        navHTML += `<button class="page-btn" data-page="${totalPages}" ${current === totalPages ? 'disabled' : ''} title="Last Page">»</button>`;

        elements.paginationNav.innerHTML = navHTML;
    }

    // =========================================================================
    // 7. EVENT LISTENERS
    // =========================================================================
    function attachEventListeners() {
        // Search input with debounce
        let searchTimeout;
        if (elements.searchInput) {
            elements.searchInput.addEventListener('input', (e) => {
                clearTimeout(searchTimeout);
                searchTimeout = setTimeout(() => {
                    state.filters.search = e.target.value;
                    applyFilters();
                }, 200);
            });
        }

        // Dropdown filters
        if (elements.ratingFilter) {
            elements.ratingFilter.addEventListener('change', (e) => {
                state.filters.rating = e.target.value;
                applyFilters();
            });
        }

        if (elements.priceFilter) {
            elements.priceFilter.addEventListener('change', (e) => {
                state.filters.price = e.target.value;
                applyFilters();
            });
        }

        if (elements.locationFilter) {
            elements.locationFilter.addEventListener('change', (e) => {
                state.filters.location = e.target.value;
                applyFilters();
            });
        }

        if (elements.cuisineFilter) {
            elements.cuisineFilter.addEventListener('change', (e) => {
                state.filters.cuisine = e.target.value;
                applyFilters();
            });
        }

        if (elements.onlineFilter) {
            elements.onlineFilter.addEventListener('change', (e) => {
                state.filters.online = e.target.value;
                applyFilters();
            });
        }

        if (elements.bookingFilter) {
            elements.bookingFilter.addEventListener('change', (e) => {
                state.filters.booking = e.target.value;
                applyFilters();
            });
        }

        // Reset Button
        if (elements.resetBtn) {
            elements.resetBtn.addEventListener('click', resetAllFilters);
        }

        // Active tags single filter removal
        if (elements.activeFilterTags) {
            elements.activeFilterTags.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-clear-key]');
                if (btn) {
                    removeSingleFilter(btn.dataset.clearKey);
                }
            });
        }

        // Page Size Selector
        if (elements.pageSizeSelect) {
            elements.pageSizeSelect.addEventListener('change', (e) => {
                state.pageSize = parseInt(e.target.value, 10);
                state.currentPage = 1;
                renderTable();
                renderPagination();
            });
        }

        // Pagination buttons delegate
        if (elements.paginationNav) {
            elements.paginationNav.addEventListener('click', (e) => {
                const btn = e.target.closest('.page-btn');
                if (btn && !btn.disabled) {
                    const page = parseInt(btn.dataset.page, 10);
                    if (page && page !== state.currentPage) {
                        state.currentPage = page;
                        renderTable();
                        renderPagination();
                        // Smooth scroll to table view
                        const tableSection = document.getElementById('explorer');
                        if (tableSection) {
                            tableSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }
                    }
                }
            });
        }

        // Column Sorting delegate
        const sortHeaders = document.querySelectorAll('th.sortable');
        sortHeaders.forEach(th => {
            th.addEventListener('click', () => {
                const field = th.dataset.sort;
                if (field) {
                    handleSort(field);
                }
            });
        });
    }

    // =========================================================================
    // 8. INITIALIZATION
    // =========================================================================
    function init() {
        initCharts();
        populateDropdowns();
        applyFilters();
        attachEventListeners();
        console.log('Zomato Analytics Dashboard initialized successfully with 12,499 unique restaurant outlets.');
    }

    // Launch on DOM Ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
