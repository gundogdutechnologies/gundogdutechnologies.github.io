const showcase = document.querySelector(".hero");
const slides = Array.from(showcase.querySelectorAll("[data-slide]"));
const dots = Array.from(showcase.querySelectorAll("[data-index]"));
let current = 0;
function show(index) {
 current = (index + slides.length) % slides.length;
 slides.forEach((slide, i) => { slide.hidden = i !== current; });
 dots.forEach((dot, i) => dot.setAttribute("aria-current", String(i === current)));
}
showcase.querySelector(".prev").addEventListener("click", () => show(current - 1));
showcase.querySelector(".next").addEventListener("click", () => show(current + 1));
dots.forEach((dot, i) => dot.addEventListener("click", () => show(i)));

const menu = document.querySelector(".menu-toggle");
const navigation = document.querySelector("#main-nav");
function setMenu(open) {
 navigation.classList.toggle("is-open", open);
 menu.setAttribute("aria-expanded", String(open));
}
menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
navigation.addEventListener("click", event => {
 if (event.target.closest("a")) setMenu(false);
});
document.addEventListener("keydown", event => {
 if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
  setMenu(false);
  menu.focus();
 }
});
