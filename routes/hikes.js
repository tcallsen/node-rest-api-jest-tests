import express from 'express';
var router = express.Router();

import { getHike, getRecentHikes, createHike } from '../services/hikeService.js';
import { getPhotosDuringHike } from '../utils/hikeUtils.js';

/**
 * Express API route returning a list of recent hikes from the Hike Service.
 * 
 * @returns {Object} Object with a 'hikes' property containing a list of recent hikes.
 */
router.get('/', async function(req, res, next) {
  const hikes = await getRecentHikes();
  res.json(hikes);
});

/**
 * Express API route returning details about the requested hike. The 'hikeId' URL parameter
 * is required and must be an integer.
 * 
 * @returns {Object} Object with a 'hikes' property containing a list of a single Object 
 *  with properties describing the requested hike.
 * @throws Error object forwarded to Express with 400 status code if the 'hikeId' URL paramater
 *  is not supplied or is not a valid integer.
 */
router.get('/:hikeId', async function(req, res, next) {
  
  // validate 'hikeId' URL param
  if (!req.params.hikeId || isNaN(req.params.hikeId)) {
    const err = new Error('required /hikes/:hikeId/ must an integer');
    err.status = 400;
    return next(err);
  }

  let hikes;
  try {
    hikes = await getHike(req.params.hikeId);
  } catch (err) {
    return next(err);
  }

  res.json(hikes);

});

/**
 * Express API route returning photos taken duering the requested hike. The 'hikeId' URL parameter
 * is required and must be an integer.
 * 
 * @returns {Object} Object with a 'photos' property containing a list of photo Objects taken
 *  during the requested hike.
 * @throws Error object forwarded to Express with 400 status code if the 'hikeId' URL paramater
 *  is not supplied or is not a valid integer.
 */
router.get('/:hikeId/photos', async function(req, res, next) {
  
  // validate 'hikeId' URL param
  if (!req.params.hikeId || isNaN(req.params.hikeId)) {
    const err = new Error('required /hikes/:hikeId/ id must an integer');
    err.status = 400;
    return next(err);
  }

  // surround in try/catch to forward any Errors on to Express
  let photos;
  try {
    photos = await getPhotosDuringHike(req.params.hikeId);
  } catch (err) {
    return next(err);
  }

  res.json(photos);

});

/**
 * Express API route for creating a new hike. Validates the request body to ensure
 * required fields are present and correctly typed.
 * 
 * @returns {Object} Object containing the created hike with a 201 status code.
 * @throws Error object forwarded to Express with 400 status code if validation fails.
 */
router.post('/', async function(req, res, next) {

  // validate 'title' - required, non-empty string
  if (!req.body.title || typeof req.body.title !== 'string' || !req.body.title.trim()) {
    const err = new Error("'title' is required and must be a non-empty string");
    err.status = 400;
    return next(err);
  }

  // validate 'date_created' - required
  if (!req.body.date_created) {
    const err = new Error("'date_created' is required");
    err.status = 400;
    return next(err);
  }

  // validate 'date_created' - must be a valid ISO 8601 date
  if (isNaN(Date.parse(req.body.date_created))) {
    const err = new Error("'date_created' must be a valid ISO 8601 date string");
    err.status = 400;
    return next(err);
  }

  // validate 'stats' - optional, but must be an object if provided
  if (req.body.stats !== undefined && (typeof req.body.stats !== 'object' || req.body.stats === null || Array.isArray(req.body.stats))) {
    const err = new Error("'stats' must be an object");
    err.status = 400;
    return next(err);
  }

  // surround in try/catch to forward any Errors on to Express
  let hike;
  try {
    hike = await createHike({
      title: req.body.title,
      date_created: req.body.date_created,
      stats: req.body.stats,
    });
  } catch (err) {
    return next(err);
  }

  res.status(201).json(hike);

});

export default router;
