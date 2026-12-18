/* Populate publication / citation metrics live from the INSPIRE-HEP API.
   Fetches every paper attributed to this author, then fills:
     - [data-metric="…"] aggregates inside any [data-metrics] container
         papers / citations / first-author-papers / first-author
     - [data-arxiv-cite="XXXX.XXXXX"] per-paper citation counts
     - [data-group-cites="first|mentored|collab"] section totals
   Runs once per page. */
(function () {
  var AUTHOR_ID = "1713307";
  var SIZE = 250;
  var API_URL =
    "https://inspirehep.net/api/literature?q=a%20Zhichao.Zeng.1&size=" + SIZE +
    "&fields=citation_count,first_author,document_type,arxiv_eprints";

  /* Match the CV section groupings so section totals stay consistent. */
  var GROUPS = {
    first: [
      "2609.22758", "2604.08647", "2412.14621",
      "2310.09910", "2110.00259", "1808.00357"
    ],
    mentored: ["2605.24174", "2504.13004", "2402.01604"],
    collab: [
      "2601.23264", "2403.09597", "2305.05067",
      "2205.02957", "2206.12425", "1711.05210"
    ]
  };

  function fetchAll(url, acc) {
    acc = acc || [];
    return fetch(url)
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (data) {
        var hits = data.hits.hits || [];
        acc = acc.concat(hits);
        var next = data.links && data.links.next;
        if (next && hits.length === SIZE) return fetchAll(next, acc);
        return acc;
      });
  }

  function ready(fn) {
    if (document.readyState !== "loading") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }

  function sumGroup(byArxiv, ids) {
    var total = 0;
    ids.forEach(function (id) {
      if (Object.prototype.hasOwnProperty.call(byArxiv, id)) total += byArxiv[id];
    });
    return total;
  }

  ready(function () {
    var roots = Array.prototype.slice.call(document.querySelectorAll("[data-metrics]"));
    var paperEls = Array.prototype.slice.call(document.querySelectorAll("[data-arxiv-cite]"));
    var groupEls = Array.prototype.slice.call(document.querySelectorAll("[data-group-cites]"));
    if (!roots.length && !paperEls.length && !groupEls.length) return;

    function setAll(key, value) {
      var formatted = value.toLocaleString("en-US");
      roots.forEach(function (root) {
        var el = root.querySelector('[data-metric="' + key + '"]');
        if (el) el.textContent = formatted;
      });
    }

    fetchAll(API_URL)
      .then(function (hits) {
        // Exclude theses and other non-paper records (INSPIRE lists a thesis).
        var papers = hits.filter(function (h) {
          var types = (h.metadata && h.metadata.document_type) || [];
          return types.indexOf("thesis") === -1;
        });

        var citations = 0;
        var firstAuthorPapers = 0;
        var firstAuthorCitations = 0;
        var byArxiv = {};

        papers.forEach(function (h) {
          var m = h.metadata || {};
          var cite = m.citation_count || 0;
          citations += cite;
          if (m.first_author && String(m.first_author.recid) === AUTHOR_ID) {
            firstAuthorPapers += 1;
            firstAuthorCitations += cite;
          }
          (m.arxiv_eprints || []).forEach(function (e) {
            if (e && e.value) byArxiv[e.value] = cite;
          });
        });

        setAll("papers", papers.length);
        setAll("citations", citations);
        setAll("first-author-papers", firstAuthorPapers);
        setAll("first-author", firstAuthorCitations);

        paperEls.forEach(function (el) {
          var id = el.getAttribute("data-arxiv-cite");
          if (id && Object.prototype.hasOwnProperty.call(byArxiv, id)) {
            el.textContent = byArxiv[id].toLocaleString("en-US");
          } else if (id) {
            el.textContent = "0";
          }
        });

        groupEls.forEach(function (el) {
          var key = el.getAttribute("data-group-cites");
          var ids = GROUPS[key];
          if (!ids) return;
          el.textContent = sumGroup(byArxiv, ids).toLocaleString("en-US");
        });

        roots.forEach(function (r) { r.classList.add("is-loaded"); });
        document.documentElement.classList.add("inspire-metrics-loaded");
      })
      .catch(function () {
        roots.forEach(function (r) { r.classList.add("is-error"); });
        document.documentElement.classList.add("inspire-metrics-error");
      });
  });
})();
