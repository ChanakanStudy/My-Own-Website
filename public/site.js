// Language toggle: Thai is the default. ?lang=en or a saved choice switches it.
(function () {
  var root = document.documentElement;
  var params = new URLSearchParams(location.search);
  var saved = null;
  try { saved = localStorage.getItem("lang"); } catch (e) {}
  var lang = params.get("lang") || saved || "th";
  if (lang !== "th" && lang !== "en") lang = "th";

  function apply(next) {
    root.lang = next;
    document.querySelectorAll("[data-title-" + next + "]").forEach(function (el) {
      document.title = el.getAttribute("data-title-" + next);
    });
    document.querySelectorAll(".lang").forEach(function (btn) {
      btn.textContent = next === "th" ? "EN" : "ไทย";
      btn.setAttribute("aria-label", next === "th" ? "Switch to English" : "เปลี่ยนเป็นภาษาไทย");
    });
    try { localStorage.setItem("lang", next); } catch (e) {}
  }

  apply(lang);
  document.addEventListener("click", function (e) {
    if (e.target.closest(".lang")) apply(root.lang === "th" ? "en" : "th");
  });

  // Email is assembled here so it is not sitting in the HTML for scrapers.
  var user = "chanakanstudy", host = "gmail.com";
  document.querySelectorAll("[data-email]").forEach(function (a) {
    a.href = "mailto:" + user + "@" + host;
    a.textContent = user + "@" + host;
  });
})();
