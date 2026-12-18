/* خِزانة — طبقة ربط: تحاكي واجهة claude.use("db" | "user" | "assets" | "downloads")
   فوق واجهة /api في هذا المشروع، فتعمل الواجهة الحالية بلا إعادة كتابة. */
(function () {
  "use strict";
  // إعدادات الدخول والتسجيل (تقرؤها الواجهة): دخول ببريد وكلمة مرور
  window.__AUTHCFG = { password: true, register: true };
  var H = { "x-khizana": "1" };

  function api(path, opt) {
    opt = opt || {};
    return fetch(path, {
      credentials: "same-origin",
      cache: "no-store",
      method: opt.method || "GET",
      body: opt.body,
      headers: Object.assign({}, H, opt.headers || {}),
    }).then(function (r) {
      if (!r.ok) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          var e = new Error("HTTP " + r.status);
          e.status = r.status;
          e.code = j && j.error;
          throw e;
        });
      }
      return r.json();
    });
  }

  var meP = null;
  function me() {
    return (
      meP ||
      (meP = api("/api/me").catch(function () {
        return { canEdit: false, id: "", name: "" };
      }))
    );
  }

  // ---- قاعدة البيانات ----
  var L = {}; // col -> {cbs, errs, docs}
  var pend = {};
  var timer = null;
  var polling = false;

  function entry(c) {
    return L[c] || (L[c] = { cbs: [], errs: [], docs: null });
  }
  function mkDoc(id, d) {
    return {
      id: id,
      exists: true,
      data: function () {
        return JSON.parse(JSON.stringify(d));
      },
    };
  }
  function snap(c) {
    var docs = (entry(c).docs || []).map(function (x) {
      return mkDoc(x.id, x.data);
    });
    return {
      docs: docs,
      size: docs.length,
      empty: !docs.length,
      forEach: function (f) {
        docs.forEach(f);
      },
    };
  }
  function fire(c) {
    entry(c).cbs.slice().forEach(function (cb) {
      try {
        cb(snap(c));
      } catch (x) {
        console.error(x);
      }
    });
  }
  function want(c) {
    pend[c] = 1;
    if (!timer) timer = setTimeout(flush, 0);
  }
  function flush() {
    timer = null;
    var cols = Object.keys(pend);
    pend = {};
    if (!cols.length) return;
    api("/api/db?cols=" + cols.join(","))
      .then(function (r) {
        cols.forEach(function (c) {
          entry(c).docs = r[c] || [];
          fire(c);
        });
      })
      .catch(function (e) {
        cols.forEach(function (c) {
          entry(c).errs.forEach(function (f) {
            if (f) f(e);
          });
        });
      });
  }
  function startPolling() {
    if (polling) return;
    polling = true;
    function tick() {
      if (document.visibilityState !== "visible") return;
      Object.keys(L).forEach(function (c) {
        if (L[c].cbs.length) want(c);
      });
    }
    setInterval(tick, 20000);
    document.addEventListener("visibilitychange", tick);
  }

  function localApply(op, col, id, data) {
    var e = entry(col);
    if (!e.docs) return;
    var i = -1;
    for (var k = 0; k < e.docs.length; k++) if (e.docs[k].id === id) i = k;
    if (op === "delete") {
      if (i >= 0) e.docs.splice(i, 1);
    } else if (op === "set") {
      if (i >= 0) e.docs[i].data = data;
      else e.docs.push({ id: id, data: data });
    } else if (op === "update" && i >= 0) {
      e.docs[i].data = Object.assign({}, e.docs[i].data, data);
    }
    fire(col);
  }

  function write(method, op, col, id, body) {
    return api("/api/db/" + col + "/" + id, {
      method: method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }).then(function () {
      localApply(op, col, id, body);
      want(col);
    });
  }

  function docRef(col, id) {
    return {
      id: id,
      get: function () {
        return api("/api/db/" + col + "/" + id).then(
          function (r) {
            return mkDoc(id, r.data || {});
          },
          function (e) {
            if (e.status === 404)
              return {
                id: id,
                exists: false,
                data: function () {
                  return undefined;
                },
              };
            throw e;
          }
        );
      },
      set: function (d) {
        return write("PUT", "set", col, id, d);
      },
      update: function (d) {
        return write("PATCH", "update", col, id, d);
      },
      delete: function () {
        return write("DELETE", "delete", col, id);
      },
    };
  }

  var db = {
    collection: function (col) {
      return {
        doc: function (id) {
          return docRef(col, id);
        },
        get: function () {
          return api("/api/db?cols=" + col).then(function (r) {
            entry(col).docs = r[col] || [];
            return snap(col);
          });
        },
        onSnapshot: function (cb, err) {
          var e = entry(col);
          e.cbs.push(cb);
          e.errs.push(err);
          if (e.docs) setTimeout(function () { cb(snap(col)); }, 0);
          else want(col);
          return function () {
            e.cbs = e.cbs.filter(function (x) { return x !== cb; });
            e.errs = e.errs.filter(function (x) { return x !== err; });
          };
        },
      };
    },
    doc: function (path) {
      var p = String(path).split("/");
      return docRef(p[0], p.slice(1).join("/"));
    },
  };

  // ---- المستخدم ----
  var JSONH = { "Content-Type": "application/json" };
  function post(method, path, body) {
    return api(path, { method: method, headers: JSONH, body: JSON.stringify(body) });
  }
  var user = {
    canEdit: function () {
      return me().then(function (m) {
        if (m.canEdit) startPolling();
        return !!m.canEdit;
      });
    },
    id: function () {
      return me().then(function (m) { return m.id; });
    },
    isOwner: function () {
      return me().then(function (m) { return !!m.isOwner; });
    },
    me: function () {
      return me();
    },
    login: function (email, password) {
      return post("POST", "/api/auth/login", { email: email, password: password }).then(function (m) {
        meP = Promise.resolve(m);
        return m;
      });
    },
    logout: function () {
      return post("POST", "/api/auth/logout", {}).then(function () {
        meP = Promise.resolve({ signedIn: false, canEdit: false, isOwner: false, status: "none", id: "", email: "", name: "" });
      });
    },
    register: function (d) {
      return post("POST", "/api/register", d).then(function (m) {
        meP = Promise.resolve(m);
        return m;
      });
    },
    members: {
      list: function () {
        return api("/api/members").then(function (r) { return r.members; });
      },
      add: function (email, password) {
        return post("POST", "/api/members", { email: email, password: password }).catch(function (e) {
          if (e.status === 409) throw new Error("exists");
          throw e;
        });
      },
      decide: function (email, status) {
        return post("PATCH", "/api/members", { email: email, status: status });
      },
      setPassword: function (email, password) {
        return post("PATCH", "/api/members", { email: email, password: password });
      },
      remove: function (email) {
        return post("DELETE", "/api/members", { email: email });
      },
    },
    profiles: function (ids) {
      return me().then(function (m) {
        var o = {};
        (ids || []).forEach(function (i) {
          o[i] = { name: i === m.id ? m.name : String(i).split("@")[0] };
        });
        return o;
      });
    },
  };

  // ---- الملفات ----
  var assets = {
    upload: function (file) {
      var fd = new FormData();
      fd.append("file", file);
      return api("/api/blob", { method: "POST", body: fd });
    },
    list: function () {
      return api("/api/blob");
    },
    delete: function (id) {
      return api("/api/blob/" + id, { method: "DELETE" });
    },
  };

  // ---- التنزيل ----
  var downloads = {
    save: function (o) {
      var b = new Blob([o.data], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = o.filename || "download.json";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        URL.revokeObjectURL(a.href);
        a.remove();
      }, 1000);
      return Promise.resolve();
    },
  };

  window.claude = {
    use: function (name) {
      var m = { db: db, user: user, assets: assets, downloads: downloads };
      return m[name] ? Promise.resolve(m[name]) : Promise.reject(new Error("unknown capability: " + name));
    },
  };
})();
