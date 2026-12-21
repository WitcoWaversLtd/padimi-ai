// JXA controller for the ChatGPT desktop app.
// Usage: osascript -l JavaScript scripts/chatgpt-control.jxa.js <action> [args...]
// Actions: state | open-settings | click <x> <y> | keystroke <text> | keycode <n> | screenshot <path> | frontmost
ObjC.import("CoreGraphics");
var se = Application("System Events");
var p = se.processes.byName("ChatGPT");

function realClick(x, y) {
  var point = $.CGPointMake(x, y);
  var down = $.CGEventCreateMouseEvent($(), $.kCGEventLeftMouseDown, point, $.kCGMouseButtonLeft);
  var up = $.CGEventCreateMouseEvent($(), $.kCGEventLeftMouseUp, point, $.kCGMouseButtonLeft);
  $.CGEventPost($.kCGHIDEventTap, down);
  $.CGEventPost($.kCGHIDEventTap, up);
  return "real click " + x + "," + y;
}

function clickAt(x, y) {
  var script = "tell application \"System Events\" to click at {" + x + ", " + y + "}";
  var shell = Application.currentApplication();
  shell.includeStandardAdditions = true;
  shell.doShellScript("osascript -e '" + script + "'");
  return "clicked " + x + "," + y;
}

function state() {
  var windows = [];
  for (var i = 0; i < p.windows.length; i++) {
    var w = p.windows[i];
    windows.push({ name: w.name(), position: w.position(), size: w.size() });
  }
  return JSON.stringify({ frontmost: p.frontmost(), windows: windows });
}

function screenshot(path) {
  var shell = Application.currentApplication();
  shell.includeStandardAdditions = true;
  shell.doShellScript("/usr/sbin/screencapture -x '" + path + "'");
  return "screenshot " + path;
}

function run(argv) {
  var action = argv[0] || "state";
  p.frontmost = true;
  switch (action) {
    case "state":
      return state();
    case "frontmost":
      p.frontmost = true;
      return "activated ChatGPT";
    case "open-settings": {
      var item = p.menuBars[0].menuBarItems.byName("ChatGPT").menus[0].menuItems.byName("Settings…");
      item.click();
      return "opened Settings";
    }
    case "click":
      return clickAt(Number(argv[1]), Number(argv[2]));
    case "realclick":
      return realClick(Number(argv[1]), Number(argv[2]));
    case "keystroke":
      se.keystroke(argv[1]);
      return "typed text";
    case "paste":
      se.keystroke("v", { using: ["command down"] });
      return "pasted clipboard";
    case "selectall":
      se.keystroke("a", { using: ["command down"] });
      return "selected all";
    case "keycode":
      se.keyCode(Number(argv[1]));
      return "sent key code " + argv[1];
    case "screenshot":
      return screenshot(argv[1]);
    default:
      throw new Error("unknown action: " + action);
  }
}
