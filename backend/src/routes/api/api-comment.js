import { getUsernameFromJWT } from "../../data/jwt-util.js";
import express from "express";
import { getCommentsWithArticleId, addComment, deleteComment, likeComment, unlikeComment, getCommentLikes,getLayer } from "../../data/comment-dao.js";
import {requiresAuthentication} from "../../middleware/auth-middleware.js";
import { getDatabase } from "../../data/database.js";

const router = express.Router();

//get comments by article id
router.get("/:articleId", async (req, res) => {
  let username = null;
  try {
    if (req.cookies.authToken) username = getUsernameFromJWT(req.cookies.authToken);
  } catch {
    // Comments stay public when a reader's session has expired.
  }
  res.set("Cache-Control", "private, no-store");
  try {
    res.json(await getCommentsWithArticleId(req.params.articleId, username));
  } catch {
    res.status(500).json({ message: "Could not load comments." });
  }
});

//create comment
router.post("/", requiresAuthentication, async (req, res) => {
  try{
    const { content, article_id, parent_cid } = req.body;
    if (!String(content || "").trim()) {
        return res.status(400).json({ message: "Comment text is required." });
    }
    if (String(content).trim().length > 2000) {
        return res.status(400).json({ message: "Comments must be 2,000 characters or fewer." });
    }
    let layer = 1;
    if(parent_cid){
    const parentLayer= await getLayer(parent_cid, article_id);
    if (!parentLayer) return res.status(404).json({ message: "Parent comment not found." });
    layer = parentLayer.layer +1;
  }
  const newComment = await addComment(content.trim(), layer, new Date().toISOString(), req.user.id, article_id, parent_cid);
  return res.status(201).json(newComment);
  }catch(err){
    console.error("Failed to add comment:", err);
    res.status(500).json({ message: "Failed to add comment" });
  }
});

//delete comment
router.delete("/:id", requiresAuthentication, async(req, res) => {
    try {
        const comment_id = req.params.id;
        const db = await getDatabase();
        const comment = await db.get(
          `SELECT comments.user_id, articles.user_id AS article_user_id
           FROM comments JOIN articles ON comments.article_id = articles.id
           WHERE comments.id = ?`,
          comment_id
        );
        if (!comment) return res.status(404).json({ message: "Comment not found." });
        if (comment.user_id !== req.user.id && comment.article_user_id !== req.user.id) {
          return res.status(403).json({ message: "You cannot delete this comment." });
        }
        await deleteComment(comment_id);
        return res.json({message:"comment and all replies deleted."});
    } catch (err) {
        res.status(500).json({message:"Could not delete this comment."});
    }
});

//like comment
router.post("/:id/like",requiresAuthentication, async (req, res) => {
    try {
      await likeComment(req.user.id, req.params.id);
      res.json({ liked: true, likes: await getCommentLikes(req.params.id) });
    } catch (err) {
      res.status(500).json({ message: "Could not update this like." });
    }
  });

//unlike comment
router.delete("/:id/like",requiresAuthentication, async (req, res) => {
    try {
      await unlikeComment(req.user.id, req.params.id);
      res.json({ liked: false, likes: await getCommentLikes(req.params.id) });
    } catch (err) {
      res.status(500).json({ message: "Could not update this like." });
    }
});

//get likes number
router.get("/:id/likes", async (req, res) => {
    try {
        const comment_id = req.params.id;
        const likes = await getCommentLikes(comment_id);
        res.json({ likes });
    } catch (err) {
        res.status(500).json({ message: "fail to get likes number." });
    }
});


export default router;
