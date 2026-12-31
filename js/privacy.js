/* The request form opens the visitor's own email app with the words filled in. Nothing is sent or saved by the site. */
document.querySelector(".ask").addEventListener("submit", (e) => {
  e.preventDefault();
  const form = e.target, words = `Hi Alpesh,\n\n${form.elements.subject.value}.\n\n${form.elements.body.value.trim()}`.trim();
  location.href = `${form.getAttribute("action")}?subject=${encodeURIComponent(form.elements.subject.value)}&body=${encodeURIComponent(words)}`;
});
