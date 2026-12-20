import { getDatabase } from "./database.js";

/* get all comments from given article id */
export async function getCommentsWithArticleId(articleId, username = null) {
  const db = await getDatabase();
  const rows = await db.all(`
    SELECT c.*, author.username, author.icon, parent_author.username AS parent_username,
           COUNT(l.comment_id) AS likes,
           MAX(CASE WHEN reader.id = l.user_id THEN 1 ELSE 0 END) AS userLiked
    FROM comments c
    LEFT JOIN users author ON author.id = c.user_id
    LEFT JOIN comments parent ON parent.id = c.parent_cid
    LEFT JOIN users parent_author ON parent_author.id = parent.user_id
    LEFT JOIN like_c l ON l.comment_id = c.id
    LEFT JOIN users reader ON reader.username = ?
    WHERE c.article_id = ?
    GROUP BY c.id
    ORDER BY c.id
  `, [username, articleId]);
  return rows.map(row => ({ ...row, userLiked: Boolean(row.userLiked) }));
}

/* add comment */
export async function addComment(content, layer, date_time, user_id, article_id, parent_cid) {
    const db = await getDatabase();
    const dbResult = await db.run(
        "INSERT INTO comments (content, layer, date_time, user_id, article_id, parent_cid) VALUES(?, ?, ?, ?, ?, ?)",
        [content, layer, date_time, user_id, article_id, parent_cid]
    );

    const newComment = await db.get(`
        SELECT 
            comments.*, 
            users.username, users.icon,
            parent_users.username AS parent_username 
        FROM comments
        LEFT JOIN users ON comments.user_id = users.id
        LEFT JOIN comments AS parent_comments ON comments.parent_cid = parent_comments.id
        LEFT JOIN users AS parent_users ON parent_comments.user_id = parent_users.id
        WHERE comments.id = ?`, 
        [dbResult.lastID]
    );

    // Get the number of likes for this comment
    newComment.likes = await getCommentLikes(newComment.id);
    return newComment;
}


/* delete comment */
export async function deleteComment(id) {
    const db = await getDatabase();
    return await db.run("DELETE FROM comments WHERE id = ?",[id]);
}

/* like */
export async function likeComment(user_id, comment_id) {
    const db = await getDatabase();
    const result = await db.run(
      "INSERT OR IGNORE INTO like_c (user_id, comment_id) VALUES (?, ?)",
      [user_id, comment_id]
    );
    return result.changes === 1;
}

/* unlike */
export async function unlikeComment(user_id, comment_id) {
    const db = await getDatabase();
    await db.run("DELETE FROM like_c WHERE user_id = ? AND comment_id = ?", [user_id, comment_id]);
}

/* get the number of likes from a comment */
export async function getCommentLikes(comment_id) {
    const db = await getDatabase();
    const result = await db.get("SELECT COUNT(*) AS like_count FROM like_c WHERE comment_id = ?", [comment_id]);
    return result ? result.like_count : 0;
}

/* get the layer from a comment */
export async function getLayer(comment_id, article_id) {
    const db = await getDatabase();
    const result = await db.get("SELECT layer FROM comments WHERE id = ? AND article_id = ?", [comment_id, article_id]);
    return result;
}