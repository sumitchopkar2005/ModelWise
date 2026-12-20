(function () {
  var script = document.currentScript;
  if (!script) return;
  var origin = new URL(script.src).origin;
  var mount = script.getAttribute("data-mount");
  var target = mount ? document.querySelector(mount) : null;
  if (!target) {
    target = document.createElement("div");
    script.parentNode.insertBefore(target, script);
  }
  var height = script.getAttribute("data-height") || "560";
  var iframe = document.createElement("iframe");
  iframe.src = origin + "/embed/calculator";
  iframe.title = "ModelWise LLM cost calculator";
  iframe.loading = "lazy";
  iframe.style.width = "100%";
  iframe.style.maxWidth = "460px";
  iframe.style.height = height + "px";
  iframe.style.border = "0";
  iframe.style.display = "block";
  iframe.setAttribute("sandbox", "allow-scripts allow-same-origin allow-popups");
  target.appendChild(iframe);
})();
