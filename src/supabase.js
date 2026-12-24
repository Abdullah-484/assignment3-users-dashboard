import { createClient } from "@supabase/supabase-js";

// Publishable API key only. Database policies protect private records and writes.
const SUPABASE_URL = "https://jvpclfmkzqdiwvaefiwm.supabase.co";
const SUPABASE_KEY = "sb_publishable_70idWtlEAPENuCAFyLqMww_wEHcxS-2";
export const db = createClient(SUPABASE_URL, SUPABASE_KEY);

async function getRows(table, columns, isAdmin, pageSize)
{
    const rows = [];
    for (let start = 0; ; start += pageSize)
    {
        let query = db.from(table).select(columns);
        if (!isAdmin) query = query.eq("is_public", true);
        const response = await query.order("id").range(start, start + pageSize - 1);
        if (response.error) throw response.error;
        rows.push(...response.data);
        if (response.data.length < pageSize) return rows;
    }
}

export async function getDashboard(isAdmin)
{
    const [users, goals] = await Promise.all([
        getRows("education_staff", "id,name,role,team,competency,avatar_url,skills,is_public,email,phone,location", isAdmin, 50),
        getRows("education_goals", "id,staff_id,title,kind,description,progress,due_date,minutes,is_public", isAdmin, 200)
    ]);
    const ids = new Set(users.map(user => user.id));
    return (
    {
        users,
        goals: goals.filter(goal => ids.has(goal.staff_id))
    });
}

async function saveRecord(table, id, values)
{
    // Create: database generates the primary key. Update: target one row by ID.
    const query = id == null
        ? db.from(table).insert(values)
        : db.from(table).update(values).eq("id", id);
    const result = await query.select("id").maybeSingle();
    if (result.error || !result.data) throw result.error || new Error("Record was not saved.");
    return result.data.id;
}

export function saveUser(id, values)
{
    return saveRecord("education_staff", id, values);
}

export function saveTraining(id, values)
{
    return saveRecord("education_goals", id, values);
}

export async function deleteUser(id, relatedCount)
{
    // Existing database function deletes linked training and user in one transaction.
    const result = await db.rpc("delete_education_employee",
    {
        target_staff_id: id,
        expected_goal_count: relatedCount
    });
    if (result.error) throw result.error;
}

export async function deleteTraining(id)
{
    const result = await db.from("education_goals").delete().eq("id", id).select("id").maybeSingle();
    if (result.error || !result.data) throw result.error || new Error("Training was not found.");
}

// Compress an uploaded profile photo; save the JPEG data in avatar_url.
// This keeps profile images under the same private/public database policy.
export async function preparePhoto(file)
{
    if (!file || !["image/jpeg", "image/png", "image/webp"].includes(file.type))
        throw new Error("Choose a JPG, PNG or WebP image.");
    if (file.size > 8 * 1024 * 1024) throw new Error("Choose an image smaller than 8 MB.");
    const url = URL.createObjectURL(file);
    try
    {
        const image = new Image();
        image.src = url;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = 320;
        canvas.height = 320;
        const context = canvas.getContext("2d");
        if (!context || !image.width || !image.height) throw new Error("Invalid image.");
        const size = Math.min(image.width, image.height);
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, 320, 320);
        context.drawImage(image, (image.width - size) / 2, (image.height - size) / 2, size, size, 0, 0, 320, 320);
        const photo = canvas.toDataURL("image/jpeg", .80);
        if (photo.length > 180000) throw new Error("Choose a simpler image.");
        return photo;
    }
    finally
    {
        URL.revokeObjectURL(url);
    }
}
