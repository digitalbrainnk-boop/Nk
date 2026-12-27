'use client'
import { createClient } from '@supabase/supabase-js'
import { env } from '../env'

/**
 * Client navigateur SANS session (les cookies sont httpOnly). Il ne sert qu'à envoyer
 * une vidéo vers une URL signée, trop lourde pour transiter par une fonction serveur.
 */
export const createUploadClient = () =>
  createClient(env.supabaseUrl, env.supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } })
