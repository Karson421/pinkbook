import express from "express";
import { upload } from "../../middleware/upload-icon-middleware.js";
import fs from "fs";
import path from "path";
import { getDatabase } from "../../data/database.js";
import {
  addArticle, updateArticle, deleteArticle, getAllArticles, getArticleById, likeArticle, unlikeArticle, getArticleLikes,deleteArticleImage
} from "../../data/article-dao.js";
import { requiresAuthentication } from "../../middleware/auth-middleware.js";

const router = express.Router();

const MAX_TITLE_LENGTH = 120;
const MAX_CONTENT_LENGTH = 10000;

function removeImageFile(filename) {
  if (!filename) return;
  const target = path.join(process.cwd(), "public/images", path.basename(filename));
  try {
    if (fs.existsSync(target)) fs.unlinkSync(target);
  } catch (err) {
    console.error("Could not remove image file:", err.message);
  }
}

function removeUploadedFile(file) {
  if (file?.path) {
    try { fs.unlinkSync(file.path); } catch { /* already gone */ }
  }
}

function validateArticleBody(title, content) {
  if (!title || !content) return "Title and content are required";
  if (String(title).trim().length > MAX_TITLE_LENGTH) return `Titles must be ${MAX_TITLE_LENGTH} characters or fewer.`;
  if (String(content).length > MAX_CONTENT_LENGTH) return `Stories must be ${MAX_CONTENT_LENGTH.toLocaleString("en-NZ")} characters or fewer.`;
  return null;
}

function escapeArticleText(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
    .replace(/\r?\n/g, "<br>");
}



// Get articles (support search, sorting, and filtering by user ID)
router.get("/", async (req, res) => {
  try {
    const { search, filterBy, sortBy, order, userId, exactDate } = req.query;
    const articles = await getAllArticles(search, filterBy, sortBy, order, userId, exactDate);
    res.json(articles);
  } catch (err) {
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }
});


// Get a single article (including comment count)
router.get("/:id", async (req, res) => {
  try {
    const db = await getDatabase();
    const articleId = req.params.id;
    

    // Get article information
    const article = await getArticleById(req.params.id);
    if (!article) return res.status(404).json({ error: "Article not found" });

    console.log("🎨 Article Image URL:", article.image_url);

    //Get comment count
    const commentCountResult = await db.get(
      "SELECT COUNT(*) AS comment_count FROM comments WHERE article_id = ?",
      [articleId]
    );
    // Ensure the frontend retrieves the comment count
    article.comment_count = commentCountResult ? commentCountResult.comment_count : 0; 
    res.json(article);
  } catch (err) {
    console.error("❌  Failed to get article details:", err.message);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }
});


// Add an article (login required)
router.post("/new", requiresAuthentication, upload.single("image"), async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: "Unauthorized: No user session" });
    }
    
    const { title, content } = req.body;
    //Get userId from session
    const userId = req.user.id;
    const problem = validateArticleBody(title, content);
    if (problem) {
      removeUploadedFile(req.file);
      return res.status(400).json({ error: problem });
    }

    const imageUrl = req.file ? req.file.filename : null;
    const safeContent = `<p>${escapeArticleText(content)}</p>`;
    const article = await addArticle({ title: title.trim(), content: safeContent, userId, imageUrl });

    res.status(201).json(article);
  } catch (err) {
    removeUploadedFile(req.file);
    console.error("❌ Error adding article:", err.message);
    res.status(500).json({ error: "Could not publish this story." });
  }
});


// Update article (login required)
router.put("/:id/edit", requiresAuthentication, upload.single("image"), async (req, res) => {
  try {
    const { title, content } = req.body;
    // Get userId from authentication
    const userId = req.user.id;
    const problem = validateArticleBody(title, content);
    if (problem) {
      removeUploadedFile(req.file);
      return res.status(400).json({ error: problem });
    }

    const existingArticle = await getArticleById(req.params.id);
    if (!existingArticle) {
      removeUploadedFile(req.file);
      return res.status(404).json({ error: "Article not found" });
    }

    if (existingArticle.user_id !== userId) {
      removeUploadedFile(req.file);
      return res.status(403).json({ error: "Unauthorized: You can only edit your own articles" });
    }

    const imageUrl = req.file ? req.file.filename : null;

    const safeContent = `<p>${escapeArticleText(content)}</p>`;
    const updatedArticle = await updateArticle(req.params.id, {
      title: title.trim(),
      content: safeContent,
      ...(imageUrl && { imageUrl })
    });
    if (imageUrl && existingArticle.image_path && existingArticle.image_path !== imageUrl) {
      removeImageFile(existingArticle.image_path);
    }

    res.status(200).json(updatedArticle);
  } catch (err) {
    removeUploadedFile(req.file);
    console.error("❌ Error updating article:", err.message);
    res.status(500).json({ error: "Could not save this story." });
  }
});


// Delete article (login required)
router.delete("/:id", requiresAuthentication, async (req, res) => {
  try {
    const userId = req.user.id; 
    console.log("🗑️ Delete Request: Article ID:", req.params.id, "User ID:", userId);

    // Get article information
    const article = await getArticleById(req.params.id);
    if (!article) {
      return res.status(404).json({ error: "Article not found" });
    }

    if (article.user_id !== userId) {
      return res.status(403).json({ error: "Unauthorized: You can only delete your own articles" });
    }

    const deleted = await deleteArticle(req.params.id);
    if (deleted) {
      removeImageFile(article.image_path);
      res.status(204).send();
    } else {
      res.status(500).json({ error: "Failed to delete article" });
    }
  } catch (err) {
    console.error("❌ Error deleting article:", err.message);
    res.status(500).json({ error: "Could not delete this article." });
  }
});



  // Like article (login required)
router.post("/:id/like", requiresAuthentication, async (req, res) => {
  try {
    const userId = req.user.id; 
    console.log("👍 Like Request:", { userId, articleId: req.params.id });

    const success = await likeArticle(userId, req.params.id);
    const likeCount = await getArticleLikes(req.params.id);

    res.json({ liked: success, like_count: likeCount });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }
});

//delete an image from the article:
router.delete("/:id/delete-image", requiresAuthentication, async (req, res) => {
  try {
    const article = await getArticleById(req.params.id);
    if (!article || !article.image_url) {
      return res.status(404).json({ error: "No image found." });
    }

    if (article.user_id !== req.user.id) {
      return res.sendStatus(403);
    }







    const imagePath = path.join(process.cwd(), "public/images", path.basename(article.image_url));
    if (fs.existsSync(imagePath)) {
      fs.unlinkSync(imagePath);
      console.log("✅ Image deleted from storage:", imagePath);
    }

    await deleteArticleImage(req.params.id);

    res.status(200).json({ message: "Image deleted." });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }
});


// Unlike (login required)
router.delete("/:id/like", requiresAuthentication, async (req, res) => {
  try {
    const userId = req.user.id; 
    console.log("👎 Unlike Request:", { userId, articleId: req.params.id });

    await unlikeArticle(userId, req.params.id);
    const likeCount = await getArticleLikes(req.params.id);

    res.json({ liked: false, like_count: likeCount });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }
});



// Get article like status (whether liked)
router.get("/:id/like/check", requiresAuthentication, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: "Unauthorized: Please log in" });
    }
    //Get current user ID
    const userId = req.user.id; 
    const articleId = req.params.id;
    const db = await getDatabase();

    console.log(`🔍 Check article ${articleId} whether by user ${userId} like`);

   
    // Check if the user has already liked
    const userLiked = await db.get(
      "SELECT * FROM like_a WHERE user_id = ? AND article_id = ?",
      [userId, articleId]
    );

    res.json({
      // `!!userLiked` ensures returning `true/false`
      isLiked: !!userLiked 
    });
  } catch (err) {
    console.error("❌ Error in like check API:", err.message);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }
});

router.get("/:id/likesAmount", async (req, res) => {
  try {
    const articleId = req.params.id;
    const db = await getDatabase();
    const likeCountResult = await db.get(
      "SELECT COUNT(*) AS like_count FROM like_a WHERE article_id = ?",
      [articleId]
    );
    res.json({ like_count: likeCountResult ? likeCountResult.like_count : 0 });
  
  } catch (err) {
    console.error("❌  Failed to get like count:", err.message);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }

});
router.stack.forEach((route) => {
  if (route.route) {
    console.log(`🛠 Registered Route: ${Object.keys(route.route.methods).join(", ").toUpperCase()} ${route.route.path}`);
  }
});
export default router;
