(function () {
  "use strict";

  var THEME_KEY = "yuto-theme";

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    var toggle = document.getElementById("theme-toggle");
    if (toggle) {
      toggle.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
    }
  }

  function initThemeToggle() {
    var toggle = document.getElementById("theme-toggle");
    if (!toggle) return;

    var current = document.documentElement.getAttribute("data-theme") || "light";
    toggle.setAttribute("aria-pressed", current === "dark" ? "true" : "false");

    toggle.addEventListener("click", function () {
      var active = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
      var next = active === "dark" ? "light" : "dark";
      applyTheme(next);
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch (e) {
        // Ignore storage errors in restricted environments
      }
    });
  }

  function initMobileNav() {
    var btn = document.getElementById("mobile-menu-btn");
    var drawer = document.getElementById("mobile-nav");
    if (!btn || !drawer) return;

    function closeMenu() {
      drawer.classList.remove("is-open");
      btn.setAttribute("aria-expanded", "false");
    }

    btn.addEventListener("click", function () {
      var isOpen = drawer.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", isOpen ? "true" : "false");
    });

    drawer.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", closeMenu);
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && drawer.classList.contains("is-open")) {
        closeMenu();
      }
    });
  }

  function initCodeCopy() {
    var blocks = document.querySelectorAll(".prose pre");
    if (!blocks.length) return;

    blocks.forEach(function (pre) {
      if (pre.closest(".code-block-wrapper")) return;

      var wrapper = document.createElement("div");
      wrapper.className = "code-block-wrapper";

      var target = pre.parentNode.classList.contains("highlight") ? pre.parentNode : pre;
      target.parentNode.insertBefore(wrapper, target);
      wrapper.appendChild(target);

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "copy-code-btn";
      btn.textContent = "Copy";
      btn.setAttribute("aria-label", "复制代码");

      btn.addEventListener("click", function () {
        var code = pre.innerText || pre.textContent || "";
        if (!navigator.clipboard) return;
        navigator.clipboard.writeText(code).then(function () {
          btn.textContent = "Copied";
          btn.classList.add("is-copied");
          setTimeout(function () {
            btn.textContent = "Copy";
            btn.classList.remove("is-copied");
          }, 1600);
        });
      });

      wrapper.appendChild(btn);
    });
  }

  function slugify(text, usedIds) {
    var base = text
      .toLowerCase()
      .trim()
      .replace(/[^\w\u4e00-\u9fa5\s-]/g, "")
      .replace(/\s+/g, "-") || "section";
    var candidate = base;
    var index = 1;
    while (usedIds[candidate]) {
      candidate = base + "-" + index;
      index += 1;
    }
    usedIds[candidate] = true;
    return candidate;
  }

  function initToc() {
    var content = document.querySelector(".post-content");
    var desktopList = document.getElementById("toc-desktop-list");
    var mobileList = document.getElementById("toc-mobile-list");
    var desktopBox = document.getElementById("toc-sidebar");
    var mobileBox = document.getElementById("toc-mobile");
    var postLayout = document.getElementById("post-layout");

    if (!content || !desktopList || !mobileList) return;

    var headings = Array.prototype.slice.call(content.querySelectorAll("h2, h3"));
    if (headings.length < 2) return;

    var usedIds = {};
    headings.forEach(function (h) {
      if (h.id) usedIds[h.id] = true;
    });

    var links = [];

    headings.forEach(function (heading) {
      if (!heading.id) {
        heading.id = slugify(heading.textContent, usedIds);
      }

      var isH3 = heading.tagName.toLowerCase() === "h3";
      [desktopList, mobileList].forEach(function (listEl, listIdx) {
        var li = document.createElement("li");
        var a = document.createElement("a");
        a.href = "#" + heading.id;
        a.textContent = heading.textContent;
        a.className = "toc-link" + (isH3 ? " is-h3" : "");
        li.appendChild(a);
        listEl.appendChild(li);
        if (listIdx === 0) {
          links.push({ id: heading.id, el: a });
        }
      });
    });

    if (desktopBox) desktopBox.classList.add("is-visible");
    if (mobileBox) mobileBox.classList.add("is-visible");
    if (postLayout) postLayout.classList.add("has-toc");

    if ("IntersectionObserver" in window && links.length) {
      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              links.forEach(function (item) {
                item.el.classList.toggle("is-active", item.id === entry.target.id);
              });
            }
          });
        },
        { rootMargin: "-80px 0px -70% 0px", threshold: 0.1 }
      );

      headings.forEach(function (h) {
        observer.observe(h);
      });
    }
  }

  function initArticleFilter() {
    var filterBar = document.getElementById("article-filter-bar");
    if (!filterBar) return;

    var buttons = Array.prototype.slice.call(filterBar.querySelectorAll(".filter-btn"));
    var items = Array.prototype.slice.call(document.querySelectorAll(".article-item"));
    var groups = Array.prototype.slice.call(document.querySelectorAll(".year-group"));
    var emptyState = document.getElementById("articles-empty");

    function applyFilter(category) {
      var visibleCount = 0;

      buttons.forEach(function (btn) {
        var active = btn.getAttribute("data-filter") === category;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });

      items.forEach(function (item) {
        var cats = (item.getAttribute("data-categories") || "").toLowerCase().split(",");
        var match = category === "all" || cats.indexOf(category) !== -1;
        item.style.display = match ? "" : "none";
        if (match) visibleCount += 1;
      });

      groups.forEach(function (group) {
        var hasVisible = Array.prototype.some.call(
          group.querySelectorAll(".article-item"),
          function (el) {
            return el.style.display !== "none";
          }
        );
        group.style.display = hasVisible ? "" : "none";
      });

      if (emptyState) {
        emptyState.hidden = visibleCount > 0;
      }
    }

    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var cat = btn.getAttribute("data-filter") || "all";
        applyFilter(cat);
        if (cat === "all") {
          history.replaceState(null, "", window.location.pathname);
        } else {
          history.replaceState(null, "", "#" + cat);
        }
      });
    });

    var hash = window.location.hash.replace("#", "").toLowerCase();
    if (hash && buttons.some(function (b) { return b.getAttribute("data-filter") === hash; })) {
      applyFilter(hash);
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    initThemeToggle();
    initMobileNav();
    initCodeCopy();
    initToc();
    initArticleFilter();
  });
})();
