/* ==========================================================================
   The Samruddhi Naturals — Interactive Shop, Product Details, Cart & Search
   ========================================================================== */

(function () {
  "use strict";

  var CART_KEY = "samruddhi_naturals_cart_v1";

  function getCatalog() {
    return window.SAMRUDDHI_CATALOG || { categories: [], products: [] };
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getUrlParam(name) {
    var params = new URLSearchParams(window.location.search);
    return params.get(name) || "";
  }

  /* ------------------------------------------------------------------------
     Cart Helpers (localStorage)
     ------------------------------------------------------------------------ */
  function loadCart() {
    try {
      var raw = localStorage.getItem(CART_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveCart(items) {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(items));
    } catch (e) {}
    updateCartBadges();
  }

  function addToCart(productId, qty) {
    var catalog = getCatalog();
    var product = catalog.products.find(function (p) { return p.id === productId; });
    if (!product) return;
    var addQty = Math.max(1, parseInt(qty, 10) || 1);
    var cart = loadCart();
    var existing = cart.find(function (item) { return item.id === productId; });
    if (existing) {
      existing.qty += addQty;
    } else {
      cart.push({ id: productId, qty: addQty });
    }
    saveCart(cart);
    showToast(product.name + " added to your basket");
  }

  function removeFromCart(productId) {
    var cart = loadCart().filter(function (item) { return item.id !== productId; });
    saveCart(cart);
  }

  function updateCartQty(productId, qty) {
    var cart = loadCart();
    var target = cart.find(function (item) { return item.id === productId; });
    if (!target) return;
    var parsed = parseInt(qty, 10);
    if (isNaN(parsed) || parsed <= 0) {
      removeFromCart(productId);
    } else {
      target.qty = parsed;
      saveCart(cart);
    }
  }

  function updateCartBadges() {
    var cart = loadCart();
    var totalCount = cart.reduce(function (sum, item) { return sum + (item.qty || 1); }, 0);
    var cartLinks = document.querySelectorAll(".main-menu__cart");
    cartLinks.forEach(function (link) {
      var badge = link.querySelector(".sn-cart-count");
      if (totalCount > 0) {
        if (!badge) {
          badge = document.createElement("span");
          badge.className = "sn-cart-count";
          link.appendChild(badge);
        }
        badge.textContent = totalCount;
      } else if (badge) {
        badge.remove();
      }
    });
  }

  function showToast(message) {
    var toast = document.getElementById("sn-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "sn-toast";
      toast.className = "sn-toast";
      document.body.appendChild(toast);
    }
    toast.innerHTML =
      '<span class="sn-toast__icon"><i class="fas fa-check"></i></span>' +
      '<span class="sn-toast__text">' + escapeHtml(message) + '</span>' +
      '<a href="cart.html" class="sn-toast__link">View Cart</a>';
    toast.classList.add("is-visible");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () {
      toast.classList.remove("is-visible");
    }, 3400);
  }

  /* ------------------------------------------------------------------------
     Global Header Search & Newsletter Handlers
     ------------------------------------------------------------------------ */
  function initGlobalInteractions() {
    // Search popup redirects to products.html?search=...
    var searchForm = document.querySelector(".search-popup__content form");
    if (searchForm) {
      searchForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var input = searchForm.querySelector('input[type="text"]');
        var query = input ? input.value.trim() : "";
        window.location.href = query
          ? "products.html?search=" + encodeURIComponent(query)
          : "products.html";
      });
    }

    // Newsletter subscription friendly UX (prevent silent mailchimp error on static site)
    var newsletterForms = document.querySelectorAll(".subscribe-one__form");
    newsletterForms.forEach(function (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var emailInput = form.querySelector('input[type="email"]');
        var responseBox = form.parentElement.querySelector(".mc-form__response");
        var email = emailInput ? emailInput.value.trim() : "";
        if (!email || email.indexOf("@") === -1) {
          if (responseBox) {
            responseBox.innerHTML = '<p class="sn-newsletter-msg is-error">Please enter a valid email address.</p>';
          }
          return;
        }
        if (responseBox) {
          responseBox.innerHTML = '<p class="sn-newsletter-msg is-success">Thank you for staying connected with Samruddhi Naturals!</p>';
        }
        if (emailInput) emailInput.value = "";
      });
    });

    // Contact form prefill from ?product=... & friendly submit feedback
    var contactForm = document.querySelector(".contact-page__form");
    if (contactForm) {
      var enquiryProduct = getUrlParam("product");
      var subjectInput = contactForm.querySelector('input[name="Subject"]');
      var messageInput = contactForm.querySelector('textarea[name="message"]');
      if (enquiryProduct) {
        if (subjectInput && !subjectInput.value) {
          subjectInput.value = "Product Enquiry: " + enquiryProduct;
        }
        if (messageInput && !messageInput.value) {
          messageInput.value = "Hello Samruddhi Naturals, I would like to enquire about " + enquiryProduct + ".";
        }
      }
      contactForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var nameVal = (contactForm.querySelector('input[name="name"]') || {}).value || "";
        var resultBox = contactForm.parentElement.querySelector(".result");
        if (resultBox) {
          resultBox.innerHTML =
            '<div class="sn-form-alert">Thank you' +
            (nameVal.trim() ? ", " + escapeHtml(nameVal.trim()) : "") +
            "! Your message has been received. We will get back to you soon, or feel free to visit our RT Nagar store.</div>";
        }
        contactForm.reset();
      });
    }
  }

  /* ------------------------------------------------------------------------
     Shop / Products Page Controller (products.html)
     ------------------------------------------------------------------------ */
  function initShopPage() {
    var gridEl = document.getElementById("sn-products-grid");
    if (!gridEl) return;

    var catalog = getCatalog();
    var state = {
      category: getUrlParam("category") || "all",
      search: getUrlParam("search") || "",
      sort: "featured",
      view: "grid",
      minPrice: 0,
      maxPrice: 2000,
      priceFilterActive: false
    };

    var catListEl = document.getElementById("sn-category-list");
    var searchInput = document.getElementById("sn-shop-search");
    var sortSelect = document.getElementById("sn-shop-sort");
    var showingEl = document.getElementById("sn-showing-text");
    var bannerEl = document.getElementById("sn-category-banner");
    var bestSellersEl = document.getElementById("sn-best-sellers");
    var gridBtn = document.getElementById("sn-view-grid");
    var listBtn = document.getElementById("sn-view-list");
    var resetBtn = document.getElementById("sn-reset-filters");
    var priceMinInput = document.getElementById("sn-price-min");
    var priceMaxInput = document.getElementById("sn-price-max");
    var priceApplyBtn = document.getElementById("sn-price-apply");

    if (searchInput && state.search) {
      searchInput.value = state.search;
    }

    // Render sidebar categories with accurate counts
    function renderCategories() {
      if (!catListEl) return;
      var html =
        '<li class="' + (state.category === "all" ? "active" : "") + '">' +
        '<a href="#all" data-category="all">All Categories <span>(' + catalog.products.length + ")</span></a>" +
        "</li>";

      catalog.categories.forEach(function (cat) {
        var count = catalog.products.filter(function (p) { return p.categoryId === cat.id; }).length;
        html +=
          '<li class="' + (state.category === cat.id ? "active" : "") + '">' +
          '<a href="#' + cat.id + '" data-category="' + cat.id + '">' +
          '<span class="sn-cat-num">' + cat.number + ".</span> " + escapeHtml(cat.name) +
          " <span>(" + count + ")</span></a></li>";
      });
      catListEl.innerHTML = html;

      catListEl.querySelectorAll("a[data-category]").forEach(function (link) {
        link.addEventListener("click", function (e) {
          e.preventDefault();
          state.category = this.getAttribute("data-category");
          updateUrl();
          renderCategories();
          renderProducts();
          var topTarget = document.querySelector(".product");
          if (topTarget && window.innerWidth < 992) {
            topTarget.scrollIntoView({ behavior: "smooth" });
          }
        });
      });
    }

    // Render sidebar Customer Favourites
    function renderBestSellers() {
      if (!bestSellersEl) return;
      var picks = ["groundnut-oil", "coconut-oil", "ghee", "honey"]
        .map(function (id) {
          return catalog.products.find(function (p) { return p.id === id; });
        })
        .filter(Boolean);

      bestSellersEl.innerHTML = picks.map(function (p) {
        return (
          "<li>" +
          '<div class="shop-best-sellers__img ' + (p.isBottle ? "is-bottle" : "") + '">' +
          '<a href="product-details.html?id=' + p.id + '">' +
          '<img src="' + p.image + '" alt="' + escapeHtml(p.name) + '">' +
          "</a></div>" +
          '<div class="shop-best-sellers__content">' +
          '<span class="sn-best-cat">' + escapeHtml(p.categoryName) + "</span>" +
          '<h4 class="shop-best-sellers__title"><a href="product-details.html?id=' + p.id + '">' + escapeHtml(p.name) + "</a></h4>" +
          '<p class="shop-best-sellers__rate">' + escapeHtml(p.priceDisplay) + "</p>" +
          "</div></li>"
        );
      }).join("");
    }

    function updateUrl() {
      var params = new URLSearchParams();
      if (state.category && state.category !== "all") params.set("category", state.category);
      if (state.search) params.set("search", state.search);
      var newUrl = window.location.pathname + (params.toString() ? "?" + params.toString() : "");
      window.history.replaceState({}, "", newUrl);
    }

    function renderCategoryBanner() {
      if (!bannerEl) return;
      if (state.category === "all") {
        bannerEl.innerHTML =
          '<div class="sn-cat-banner__content">' +
          '<span class="sn-cat-banner__eyebrow">Our Complete Collection</span>' +
          '<h3 class="sn-cat-banner__title">Everything Natural, All in One Place.</h3>' +
          '<p class="sn-cat-banner__desc">Explore our curated collection of 44 everyday essentials across 10 natural and traditional categories.</p>' +
          "</div>";
        return;
      }
      var cat = catalog.categories.find(function (c) { return c.id === state.category; });
      if (!cat) return;
      bannerEl.innerHTML =
        '<div class="sn-cat-banner__media">' +
        '<img src="' + cat.image + '" alt="' + escapeHtml(cat.name) + '">' +
        "</div>" +
        '<div class="sn-cat-banner__content">' +
        '<span class="sn-cat-banner__eyebrow">Category ' + cat.number + "</span>" +
        '<h3 class="sn-cat-banner__title">' + escapeHtml(cat.name) + "</h3>" +
        '<p class="sn-cat-banner__desc">' + escapeHtml(cat.description) + "</p>" +
        "</div>";
    }

    function getFilteredProducts() {
      var list = catalog.products.slice();

      if (state.category && state.category !== "all") {
        list = list.filter(function (p) { return p.categoryId === state.category; });
      }

      if (state.search) {
        var q = state.search.toLowerCase();
        list = list.filter(function (p) {
          return (
            p.name.toLowerCase().indexOf(q) !== -1 ||
            p.categoryName.toLowerCase().indexOf(q) !== -1 ||
            p.shortDesc.toLowerCase().indexOf(q) !== -1 ||
            p.description.toLowerCase().indexOf(q) !== -1
          );
        });
      }

      if (state.priceFilterActive) {
        list = list.filter(function (p) {
          if (p.price === null) return false;
          return p.price >= state.minPrice && p.price <= state.maxPrice;
        });
      }

      if (state.sort === "price-asc") {
        list.sort(function (a, b) {
          var pa = a.price !== null ? a.price : 999999;
          var pb = b.price !== null ? b.price : 999999;
          return pa - pb;
        });
      } else if (state.sort === "price-desc") {
        list.sort(function (a, b) {
          var pa = a.price !== null ? a.price : -1;
          var pb = b.price !== null ? b.price : -1;
          return pb - pa;
        });
      } else if (state.sort === "name-asc") {
        list.sort(function (a, b) { return a.name.localeCompare(b.name); });
      }

      return list;
    }

    function renderProducts() {
      renderCategoryBanner();
      var items = getFilteredProducts();

      if (showingEl) {
        var label = items.length === 1 ? "Product" : "Products";
        showingEl.textContent = "Showing " + items.length + " " + label +
          (state.category !== "all" ? " in this category" : " of " + catalog.products.length);
      }

      if (items.length === 0) {
        gridEl.innerHTML =
          '<div class="col-12"><div class="sn-empty-state">' +
          '<h4>No matching products found</h4>' +
          '<p>Try clearing your search or selecting another category to explore our natural collection.</p>' +
          '<button type="button" class="thm-btn" id="sn-empty-reset">View All Products</button>' +
          "</div></div>";
        var emptyReset = document.getElementById("sn-empty-reset");
        if (emptyReset) {
          emptyReset.addEventListener("click", resetAllFilters);
        }
        return;
      }

      var isList = state.view === "list";
      gridEl.className = isList ? "row sn-products-list-mode" : "row";

      gridEl.innerHTML = items.map(function (p) {
        var colClass = isList ? "col-12" : "col-xl-4 col-lg-6 col-md-6";
        var priceClass = p.price === null ? "sn-product-card__price is-request" : "sn-product-card__price";
        var actionBtn = p.price !== null
          ? '<button type="button" class="thm-btn sn-product-card__btn js-add-cart" data-id="' + p.id + '">Add to Cart</button>'
          : '<a href="product-details.html?id=' + p.id + '" class="thm-btn sn-product-card__btn">View Details</a>';

        return (
          '<div class="' + colClass + '">' +
          '<div class="sn-product-card ' + (isList ? "is-list" : "") + '">' +
          '<a href="product-details.html?id=' + p.id + '" class="sn-product-card__media ' + (p.isBottle ? "is-bottle" : "") + '">' +
          '<img src="' + p.image + '" alt="' + escapeHtml(p.name) + '" loading="lazy">' +
          '<span class="sn-product-card__cat-pill">' + escapeHtml(p.categoryName) + "</span>" +
          "</a>" +
          '<div class="sn-product-card__body">' +
          '<h4 class="sn-product-card__title"><a href="product-details.html?id=' + p.id + '">' + escapeHtml(p.name) + "</a></h4>" +
          '<p class="sn-product-card__tagline">' + escapeHtml(p.shortDesc) + "</p>" +
          '<div class="sn-product-card__meta">' +
          '<span class="' + priceClass + '">' + escapeHtml(p.priceDisplay) + "</span>" +
          '<span class="sn-product-card__qty">' + escapeHtml(p.quantity) + "</span>" +
          "</div>" +
          '<div class="sn-product-card__actions">' +
          actionBtn +
          '<a href="product-details.html?id=' + p.id + '" class="sn-product-card__details-link" aria-label="View ' + escapeHtml(p.name) + '">Details <i class="icon-right-arrow"></i></a>' +
          "</div>" +
          "</div>" +
          "</div>" +
          "</div>"
        );
      }).join("");

      gridEl.querySelectorAll(".js-add-cart").forEach(function (btn) {
        btn.addEventListener("click", function () {
          addToCart(this.getAttribute("data-id"), 1);
        });
      });
    }

    function resetAllFilters() {
      state.category = "all";
      state.search = "";
      state.sort = "featured";
      state.minPrice = 0;
      state.maxPrice = 2000;
      state.priceFilterActive = false;
      if (searchInput) searchInput.value = "";
      if (priceMinInput) priceMinInput.value = "80";
      if (priceMaxInput) priceMaxInput.value = "1850";
      if (sortSelect) sortSelect.value = "featured";
      updateUrl();
      renderCategories();
      renderProducts();
    }

    // Event Listeners
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.search = this.value.trim();
        updateUrl();
        renderProducts();
      });
      var searchFormParent = searchInput.closest("form");
      if (searchFormParent) {
        searchFormParent.addEventListener("submit", function (e) { e.preventDefault(); });
      }
    }

    if (sortSelect) {
      sortSelect.addEventListener("change", function () {
        state.sort = this.value;
        renderProducts();
      });
    }

    if (gridBtn && listBtn) {
      gridBtn.addEventListener("click", function (e) {
        e.preventDefault();
        state.view = "grid";
        gridBtn.classList.add("is-active");
        listBtn.classList.remove("is-active");
        renderProducts();
      });
      listBtn.addEventListener("click", function (e) {
        e.preventDefault();
        state.view = "list";
        listBtn.classList.add("is-active");
        gridBtn.classList.remove("is-active");
        renderProducts();
      });
    }

    if (priceApplyBtn && priceMinInput && priceMaxInput) {
      priceApplyBtn.addEventListener("click", function (e) {
        e.preventDefault();
        state.minPrice = parseInt(priceMinInput.value, 10) || 0;
        state.maxPrice = parseInt(priceMaxInput.value, 10) || 2000;
        state.priceFilterActive = true;
        renderProducts();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", function (e) {
        e.preventDefault();
        resetAllFilters();
      });
    }

    renderCategories();
    renderBestSellers();
    renderProducts();
  }

  /* ------------------------------------------------------------------------
     Product Details Page Controller (product-details.html)
     ------------------------------------------------------------------------ */
  function initProductDetailsPage() {
    var rootEl = document.getElementById("sn-product-detail-root");
    if (!rootEl) return;

    var catalog = getCatalog();
    var productId = getUrlParam("id") || "groundnut-oil";
    var product = catalog.products.find(function (p) { return p.id === productId; }) || catalog.products[0];
    if (!product) return;

    document.title = product.name + " | The Samruddhi Naturals";

    var pageTitleEl = document.getElementById("sn-pd-page-title");
    var crumbCatEl = document.getElementById("sn-pd-crumb-cat");
    var crumbNameEl = document.getElementById("sn-pd-crumb-name");
    if (pageTitleEl) pageTitleEl.textContent = product.name;
    if (crumbCatEl) {
      crumbCatEl.textContent = product.categoryName;
      crumbCatEl.href = "products.html?category=" + product.categoryId;
    }
    if (crumbNameEl) crumbNameEl.textContent = product.name;

    var imgEl = document.getElementById("sn-pd-image");
    var imgWrapEl = document.getElementById("sn-pd-image-wrap");
    if (imgEl) {
      imgEl.src = product.image;
      imgEl.alt = product.name;
    }
    if (imgWrapEl) {
      imgWrapEl.classList.toggle("is-bottle", !!product.isBottle);
    }

    var badgeEl = document.getElementById("sn-pd-category-badge");
    var titleEl = document.getElementById("sn-pd-title");
    var priceEl = document.getElementById("sn-pd-price");
    var taglineEl = document.getElementById("sn-pd-tagline");
    var descEl = document.getElementById("sn-pd-description");
    var specProductEl = document.getElementById("sn-spec-product");
    var specCatEl = document.getElementById("sn-spec-category");
    var specQtyEl = document.getElementById("sn-spec-quantity");
    var specPriceEl = document.getElementById("sn-spec-price");

    if (badgeEl) {
      badgeEl.textContent = product.categoryName;
      badgeEl.href = "products.html?category=" + product.categoryId;
    }
    if (titleEl) titleEl.textContent = product.name;
    if (priceEl) {
      priceEl.textContent = product.priceDisplay;
      priceEl.classList.toggle("is-request", product.price === null);
    }
    if (taglineEl) taglineEl.textContent = product.shortDesc;
    if (descEl) descEl.textContent = product.description;
    if (specProductEl) specProductEl.textContent = product.name;
    if (specCatEl) specCatEl.textContent = product.categoryName;
    if (specQtyEl) specQtyEl.textContent = product.quantity;
    if (specPriceEl) specPriceEl.textContent = product.priceDisplay;

    // Quantity Controls
    var qtyInput = document.getElementById("sn-pd-qty");
    var subBtn = document.getElementById("sn-pd-qty-sub");
    var addBtn = document.getElementById("sn-pd-qty-add");
    if (qtyInput && subBtn && addBtn) {
      subBtn.addEventListener("click", function () {
        var val = parseInt(qtyInput.value, 10) || 1;
        if (val > 1) qtyInput.value = val - 1;
      });
      addBtn.addEventListener("click", function () {
        var val = parseInt(qtyInput.value, 10) || 1;
        qtyInput.value = val + 1;
      });
    }

    // Add to Cart & Buy Now
    var addToCartBtn = document.getElementById("sn-pd-add-cart");
    var buyNowBtn = document.getElementById("sn-pd-buy-now");
    if (addToCartBtn) {
      addToCartBtn.addEventListener("click", function (e) {
        e.preventDefault();
        var qty = qtyInput ? parseInt(qtyInput.value, 10) || 1 : 1;
        addToCart(product.id, qty);
      });
    }
    if (buyNowBtn) {
      if (product.price === null) {
        buyNowBtn.textContent = "Enquire About Product";
        buyNowBtn.href = "contact.html?product=" + encodeURIComponent(product.name);
      } else {
        buyNowBtn.textContent = "Buy Now";
        buyNowBtn.addEventListener("click", function (e) {
          e.preventDefault();
          var qty = qtyInput ? parseInt(qtyInput.value, 10) || 1 : 1;
          addToCart(product.id, qty);
          window.location.href = "cart.html";
        });
      }
    }

    // Related Products
    var relatedEl = document.getElementById("sn-related-products");
    if (relatedEl) {
      var related = catalog.products.filter(function (p) {
        return p.categoryId === product.categoryId && p.id !== product.id;
      });
      if (related.length < 4) {
        var extras = catalog.products.filter(function (p) {
          return p.id !== product.id && p.categoryId !== product.categoryId && p.featured;
        });
        related = related.concat(extras);
      }
      related = related.slice(0, 4);

      relatedEl.innerHTML = related.map(function (p) {
        return (
          '<div class="col-xl-3 col-lg-6 col-md-6">' +
          '<div class="sn-product-card">' +
          '<a href="product-details.html?id=' + p.id + '" class="sn-product-card__media ' + (p.isBottle ? "is-bottle" : "") + '">' +
          '<img src="' + p.image + '" alt="' + escapeHtml(p.name) + '" loading="lazy">' +
          '<span class="sn-product-card__cat-pill">' + escapeHtml(p.categoryName) + "</span>" +
          "</a>" +
          '<div class="sn-product-card__body">' +
          '<h4 class="sn-product-card__title"><a href="product-details.html?id=' + p.id + '">' + escapeHtml(p.name) + "</a></h4>" +
          '<p class="sn-product-card__tagline">' + escapeHtml(p.shortDesc) + "</p>" +
          '<div class="sn-product-card__meta">' +
          '<span class="sn-product-card__price ' + (p.price === null ? "is-request" : "") + '">' + escapeHtml(p.priceDisplay) + "</span>" +
          '<span class="sn-product-card__qty">' + escapeHtml(p.quantity) + "</span>" +
          "</div>" +
          '<div class="sn-product-card__actions">' +
          '<a href="product-details.html?id=' + p.id + '" class="thm-btn sn-product-card__btn">View Product</a>' +
          "</div></div></div></div>"
        );
      }).join("");
    }
  }

  /* ------------------------------------------------------------------------
     Cart Page Controller (cart.html)
     ------------------------------------------------------------------------ */
  function initCartPage() {
    var tbody = document.getElementById("sn-cart-tbody");
    if (!tbody) return;

    var catalog = getCatalog();
    var subtotalEl = document.getElementById("sn-cart-subtotal");
    var totalEl = document.getElementById("sn-cart-total");
    var enquiryLink = document.getElementById("sn-cart-enquire");
    var emptyWrap = document.getElementById("sn-cart-empty");
    var tableWrap = document.getElementById("sn-cart-content");

    function renderCart() {
      var cart = loadCart();
      var enriched = cart.map(function (entry) {
        var product = catalog.products.find(function (p) { return p.id === entry.id; });
        return product ? { product: product, qty: entry.qty } : null;
      }).filter(Boolean);

      if (enriched.length === 0) {
        if (emptyWrap) emptyWrap.style.display = "block";
        if (tableWrap) tableWrap.style.display = "none";
        return;
      }

      if (emptyWrap) emptyWrap.style.display = "none";
      if (tableWrap) tableWrap.style.display = "block";

      var subtotal = 0;
      var hasRequestItem = false;
      var summaryNames = [];

      tbody.innerHTML = enriched.map(function (row) {
        var p = row.product;
        summaryNames.push(p.name + " (x" + row.qty + ")");
        var lineTotalText = "Price on Request";
        if (p.price !== null) {
          var lineTotal = p.price * row.qty;
          subtotal += lineTotal;
          lineTotalText = "₹" + lineTotal.toLocaleString("en-IN");
        } else {
          hasRequestItem = true;
        }

        return (
          "<tr>" +
          "<td>" +
          '<div class="product-box">' +
          '<div class="img-box ' + (p.isBottle ? "is-bottle" : "") + '">' +
          '<img src="' + p.image + '" alt="' + escapeHtml(p.name) + '">' +
          "</div>" +
          "<div>" +
          '<h3><a href="product-details.html?id=' + p.id + '">' + escapeHtml(p.name) + "</a></h3>" +
          '<span class="sn-cart-meta">' + escapeHtml(p.categoryName) + " • " + escapeHtml(p.quantity) + "</span>" +
          "</div>" +
          "</div>" +
          "</td>" +
          "<td>" + escapeHtml(p.priceDisplay) + "</td>" +
          "<td>" +
          '<div class="quantity-box">' +
          '<button type="button" class="sub js-cart-sub" data-id="' + p.id + '"><i class="fa fa-minus"></i></button>' +
          '<input type="number" class="js-cart-input" data-id="' + p.id + '" value="' + row.qty + '" min="1" />' +
          '<button type="button" class="add js-cart-add" data-id="' + p.id + '"><i class="fa fa-plus"></i></button>' +
          "</div>" +
          "</td>" +
          "<td><strong>" + lineTotalText + "</strong></td>" +
          "<td>" +
          '<div class="cross-icon js-cart-remove" data-id="' + p.id + '" role="button" tabindex="0" aria-label="Remove item">' +
          '<i class="icon-close remove-icon"></i>' +
          "</div>" +
          "</td>" +
          "</tr>"
        );
      }).join("");

      var totalLabel = subtotal > 0
        ? "₹" + subtotal.toLocaleString("en-IN") + (hasRequestItem ? " + Enquired items" : "")
        : "Price on Request";

      if (subtotalEl) subtotalEl.textContent = totalLabel;
      if (totalEl) totalEl.textContent = totalLabel;
      if (enquiryLink) {
        enquiryLink.href = "contact.html?product=" + encodeURIComponent(summaryNames.join(", "));
      }

      tbody.querySelectorAll(".js-cart-sub").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = this.getAttribute("data-id");
          var item = loadCart().find(function (c) { return c.id === id; });
          if (item && item.qty > 1) {
            updateCartQty(id, item.qty - 1);
            renderCart();
          }
        });
      });
      tbody.querySelectorAll(".js-cart-add").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = this.getAttribute("data-id");
          var item = loadCart().find(function (c) { return c.id === id; });
          if (item) {
            updateCartQty(id, item.qty + 1);
            renderCart();
          }
        });
      });
      tbody.querySelectorAll(".js-cart-input").forEach(function (input) {
        input.addEventListener("change", function () {
          updateCartQty(this.getAttribute("data-id"), this.value);
          renderCart();
        });
      });
      tbody.querySelectorAll(".js-cart-remove").forEach(function (btn) {
        btn.addEventListener("click", function () {
          removeFromCart(this.getAttribute("data-id"));
          renderCart();
        });
      });
    }

    renderCart();
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", function () {
    updateCartBadges();
    initGlobalInteractions();
    initShopPage();
    initProductDetailsPage();
    initCartPage();
  });

  window.SamruddhiShop = {
    addToCart: addToCart,
    loadCart: loadCart
  };
})();
