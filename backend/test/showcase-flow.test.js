import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const backendDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const schemaPath = path.join(backendDirectory, "src/sql/demo-schema.sql");
const origin = "http://localhost:5175";

async function startServer(databasePath) {
  const child = spawn(process.execPath, ["src/app.js"], {
    cwd: backendDirectory,
    env: {
      ...process.env,
      APP_MODE: "showcase",
      NODE_ENV: "test",
      DB_FILENAME: databasePath,
      DB_INIT_SCRIPT: schemaPath,
      DEMO_USERNAME: "showcase",
      DEMO_PASSWORD: "blog-showcase-demo",
      JWT_KEY: "test-only-blog-showcase-secret-123456",
      PORT: "0",
      FRONTEND_ORIGIN: origin,
      PUBLIC_IMAGES_URL: "http://localhost:3030/images"
    },
    stdio: ["ignore", "pipe", "pipe"]
  });

  let output = "";
  const port = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`Server did not start. ${output}`)), 10000);
    child.stdout.on("data", (chunk) => {
      output += chunk.toString();
      const match = output.match(/Blog API listening on http:\/\/localhost:(\d+)/);
      if (match) {
        clearTimeout(timeout);
        resolve(Number(match[1]));
      }
    });
    child.stderr.on("data", (chunk) => {
      output += chunk.toString();
    });
    child.once("exit", (code) => {
      clearTimeout(timeout);
      reject(new Error(`Server exited with code ${code}. ${output}`));
    });
  });

  return {
    child,
    baseUrl: `http://localhost:${port}`,
    async stop() {
      if (child.exitCode !== null) return;
      child.kill("SIGTERM");
      await new Promise((resolve) => child.once("exit", resolve));
    }
  };
}

test("fresh empty SQLite file supports the complete local blog flow", async (t) => {
  const temporaryDirectory = await mkdtemp(path.join(os.tmpdir(), "blog-showcase-test-"));
  const databasePath = path.join(temporaryDirectory, "already-created-empty.sqlite");
  await writeFile(databasePath, "");

  let server = await startServer(databasePath);
  t.after(async () => {
    await server.stop();
    await rm(temporaryDirectory, { recursive: true, force: true });
  });

  const corsResponse = await fetch(`${server.baseUrl}/api/articles`, {
    method: "OPTIONS",
    headers: {
      Origin: origin,
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type"
    }
  });
  assert.equal(corsResponse.status, 204);
  assert.equal(corsResponse.headers.get("access-control-allow-origin"), origin);
  assert.equal(corsResponse.headers.get("access-control-allow-credentials"), "true");

  const initialArticlesResponse = await fetch(`${server.baseUrl}/api/articles?sortBy=not-a-column`);
  assert.equal(initialArticlesResponse.status, 200);
  const initialArticles = await initialArticlesResponse.json();
  assert.equal(initialArticles.length, 22);
  assert.equal(new Set(initialArticles.map((article) => article.username)).size, 6);
  const seededCommentsResponse = await fetch(`${server.baseUrl}/api/comments/${initialArticles[0].id}`);
  assert.equal(seededCommentsResponse.status, 200);
  const seededComments = await seededCommentsResponse.json();
  assert.ok(seededComments.length >= 3);

  const loginResponse = await fetch(`${server.baseUrl}/api/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify({ username: "showcase", password: "blog-showcase-demo" })
  });
  assert.equal(loginResponse.status, 200);
  const setCookie = loginResponse.headers.get("set-cookie");
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Lax/i);
  const cookie = setCookie.split(";")[0];

  const sessionResponse = await fetch(`${server.baseUrl}/api/auth/check`, {
    headers: { Origin: origin, Cookie: cookie }
  });
  assert.equal(sessionResponse.status, 200);

  const profileResponse = await fetch(`${server.baseUrl}/api/users`, {
    headers: { Origin: origin, Cookie: cookie }
  });
  assert.equal(profileResponse.status, 200);
  const profile = await profileResponse.json();
  assert.equal(profile.username, "showcase");
  assert.equal(Object.hasOwn(profile, "pwd"), false);

  const registration = new FormData();
  registration.set("username", "new-reader");
  registration.set("fname", "New");
  registration.set("lname", "Reader");
  registration.set("description", "A synthetic test account.");
  registration.set("dob", "");
  registration.set("pwd", "reader-password-123");
  registration.set("icon", "avatar2.jpg");

  const registrationResponse = await fetch(`${server.baseUrl}/api/users/register`, {
    method: "POST",
    headers: { Origin: origin },
    body: registration
  });
  assert.equal(registrationResponse.status, 201);
  const newUser = await registrationResponse.json();
  assert.equal(newUser.username, "new-reader");
  assert.equal(Object.hasOwn(newUser, "pwd"), false);

  const newUserLogin = await fetch(`${server.baseUrl}/api/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify({ username: "new-reader", password: "reader-password-123" })
  });
  assert.equal(newUserLogin.status, 200);
  const newUserCookie = newUserLogin.headers.get("set-cookie").split(";")[0];

  const seededComment = seededComments[0];
  const listUrl = `${server.baseUrl}/api/comments/${initialArticles[0].id}`;
  const likeUrl = `${server.baseUrl}/api/comments/${seededComment.id}/like`;
  const readerHeaders = { Origin: origin, Cookie: newUserCookie };
  const loadNote = async (headers) => {
    const response = await fetch(listUrl, { headers });
    assert.equal(response.status, 200);
    return (await response.json()).find(note => note.id === seededComment.id);
  };
  assert.equal(seededComment.userLiked, false);
  assert.equal(typeof seededComment.likes, "number");
  for (let i = 0; i < 2; i++) {
    const likeResponse = await fetch(likeUrl, { method: "POST", headers: readerHeaders });
    assert.equal(likeResponse.status, 200);
    const payload = await likeResponse.json();
    assert.equal(payload.liked, true);
    assert.equal(payload.likes, seededComment.likes + 1);
  }
  const likedNote = await loadNote(readerHeaders);
  assert.equal(likedNote.userLiked, true);
  assert.equal(likedNote.likes, seededComment.likes + 1);
  assert.equal((await loadNote({})).userLiked, false);
  const unlikeResponse = await fetch(likeUrl, { method: "DELETE", headers: readerHeaders });
  assert.equal(unlikeResponse.status, 200);
  assert.deepEqual(await unlikeResponse.json(), { liked: false, likes: seededComment.likes });
  assert.equal((await loadNote(readerHeaders)).likes, seededComment.likes);
  const wildcardResults = await (await fetch(`${server.baseUrl}/api/articles?filterBy=all&search=${encodeURIComponent("%")}`)).json();
  assert.equal(wildcardResults.length, 0);
  const allFieldResults = await (await fetch(`${server.baseUrl}/api/articles?filterBy=all&search=${encodeURIComponent("ferry")}`)).json();
  assert.equal(allFieldResults.length, 1);
  const day = initialArticles[0].date_time.slice(0, 10);
  const dateResults = await fetch(`${server.baseUrl}/api/articles?filterBy=date_time&exactDate=${day}&search=unused-old-filter`);
  const sameDay = await dateResults.json();
  assert.ok(sameDay.some(row => row.id === initialArticles[0].id));
  assert.ok(sameDay.every(row => row.date_time.slice(0, 10) === day));

  const unauthorizedCommentDelete = await fetch(`${server.baseUrl}/api/comments/${seededComment.id}`, {
    method: "DELETE",
    headers: { Origin: origin, Cookie: newUserCookie }
  });
  assert.equal(unauthorizedCommentDelete.status, 403);

  const createArticleResponse = await fetch(`${server.baseUrl}/api/articles/new`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
      Cookie: newUserCookie
    },
    body: JSON.stringify({
      title: "A test article",
      content: "A short article with <script>alert('unsafe')</script>."
    })
  });
  assert.equal(createArticleResponse.status, 201);
  const createdArticle = await createArticleResponse.json();

  const articleResponse = await fetch(`${server.baseUrl}/api/articles/${createdArticle.id}`);
  assert.equal(articleResponse.status, 200);
  const article = await articleResponse.json();
  assert.equal(article.title, "A test article");
  assert.equal(article.username, "new-reader");
  assert.equal(article.comment_count, 0);
  assert.match(article.content, /&lt;script&gt;/);
  assert.doesNotMatch(article.content, /<script>/);

  const spoofedCommentResponse = await fetch(`${server.baseUrl}/api/comments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
      Cookie: newUserCookie
    },
    body: JSON.stringify({
      content: "A comment posted by the authenticated test user.",
      user_id: 1,
      article_id: createdArticle.id
    })
  });
  assert.equal(spoofedCommentResponse.status, 201);
  const createdComment = await spoofedCommentResponse.json();
  assert.equal(createdComment.user_id, newUser.id);

  await server.stop();
  server = await startServer(databasePath);
  const persistedResponse = await fetch(`${server.baseUrl}/api/articles`);
  assert.equal(persistedResponse.status, 200);
  assert.equal((await persistedResponse.json()).length, initialArticles.length + 1);
  const persistedComments = await fetch(`${server.baseUrl}/api/comments/${initialArticles[0].id}`);
  assert.equal((await persistedComments.json()).length, seededComments.length);
});
