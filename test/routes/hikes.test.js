import request from 'supertest';

import app from '../../app.js';

// unrelated to .mock() call below - using with .spyOn() in individual test
import * as hikeService from '../../services/hikeService.js';

// include manual mock of the hikingService module - https://jestjs.io/docs/manual-mocks
//  see full definition of manual mock in '../../services/__mocks__/hikeService.js'
jest.mock('../../services/hikeService.js');

describe('Hikes Route Tests', () => {

  test('/hikes should return a list of hikes', async () => {
    const response = await request(app).get("/hikes");
    expect(response.statusCode).toBe(200);
    expect(response.body.hikes.length).toBe(3);
  });

  test('/hikes/{id} should return details about a hike', async () => {
    const response = await request(app).get("/hikes/123");
    expect(response.statusCode).toBe(200);
    expect(response.body.hikes.length).toBe(1);
    expect(response.body.hikes[0].route_id).toBe(123);
    expect(response.body.hikes[0].title).toBe('Hightower Demo Ride');
  });

  test('/hikes/{id}/photos should return a list of photos', async () => {
    const response = await request(app).get("/hikes/123/photos");
    expect(response.statusCode).toBe(200);
    expect(response.body.photos.length).toBe(2);
  });
  
  test('confirm hike time ranges used during getPhotosDuringHike()', async () => {
    
    jest.resetAllMocks();

    // mock getHike() method call with response specific to this test
    //  note: requies hikeService to be a valid ES6 module for this spy to be hoisted
    jest.spyOn(hikeService, 'getHike').mockImplementation(() => {
      return {
        "hikes": [
            {
                "route_id": 123,
                "title": "My Mocked Hike",
                "stats": {
                    "startTime": "2019-10-30T16:49:40Z",
                    "endTime": "2019-10-30T19:05:28Z"
                }
            }
        ]
      }
    });

    // spy on hikeService.getPhotosByTimeRange() with a mock implementation provided and 
    //  track spy reference in getPhotosByTimeRangeMock for assertions later in test
    const getPhotosByTimeRangeMock = jest.spyOn(hikeService, 'getPhotosByTimeRange').mockImplementation(async () => {
      return JSON.parse(fs.readFileSync('./test/resources/json/mock-get-hike-photos.json'));
    });
    
    await request(app).get("/hikes/123/photos");
    
    // confirm mock was called once - make sure to reset mocks inbetween tests otherwise
    //  .calls will include calls from all tests instead of just this one
    expect(getPhotosByTimeRangeMock.mock.calls.length).toBe(1);

    // confirm parameters passed to mocked function
    expect(getPhotosByTimeRangeMock.mock.calls[0][0]).toBe('2019-10-30T16:49:40Z');
    expect(getPhotosByTimeRangeMock.mock.calls[0][1]).toBe('2019-10-30T19:05:28Z');

  });

  test('Should return 400 if invalid /hikes/{id} supplied', async () => {
    const rootRouteResponse = await request(app).get("/hikes/invalid-hike-id");
    expect(rootRouteResponse.statusCode).toBe(400);
    expect(rootRouteResponse.body.error).toBeDefined();
  });

  test('Should return 401 for non-supported routes', async () => {
    const rootRouteResponse = await request(app).get("/");
    expect(rootRouteResponse.statusCode).toBe(401);
    const invalidRouteResponse = await request(app).get("/invalid-route");
    expect(invalidRouteResponse.statusCode).toBe(401);
  });

  test('Should return 404 if /hikes/{id} not found', async () => {
    
    // mock Error response when hike not found 
    jest.spyOn(hikeService, 'getHike').mockImplementation(() => {
      const err = new Error('hike not found');
      err.status = 404;
      throw err;
    });
    
    const rootRouteResponse = await request(app).get("/hikes/123");
    expect(rootRouteResponse.statusCode).toBe(404);
    expect(rootRouteResponse.body.error).toBe('hike not found');
  });

  describe('POST /hikes', () => {

    test('should create a hike and return 201 with valid body', async () => {

      // mock createHike response for this test
      jest.spyOn(hikeService, 'createHike').mockImplementation(async () => {
        return {
          "hike": {
            "route_id": 456,
            "title": "Mt. Rainier",
            "date_created": "2026-02-08T10:00:00Z",
            "stats": null
          }
        };
      });

      const response = await request(app)
        .post("/hikes")
        .send({ title: "Mt. Rainier", date_created: "2026-02-08T10:00:00Z" });
      expect(response.statusCode).toBe(201);
      expect(response.body.hike).toBeDefined();
      expect(response.body.hike.route_id).toBe(456);
      expect(response.body.hike.title).toBe('Mt. Rainier');
    });

    test('should create a hike with optional stats and return 201', async () => {

      // mock createHike response for this test
      jest.spyOn(hikeService, 'createHike').mockImplementation(async () => {
        return {
          "hike": {
            "route_id": 456,
            "title": "Mt. Rainier",
            "date_created": "2026-02-08T10:00:00Z",
            "stats": { "distance": 12 }
          }
        };
      });

      const response = await request(app)
        .post("/hikes")
        .send({
          title: "Mt. Rainier",
          date_created: "2026-02-08T10:00:00Z",
          stats: { distance: 12 }
        });
      expect(response.statusCode).toBe(201);
      expect(response.body.hike).toBeDefined();
      expect(response.body.hike.stats.distance).toBe(12);
    });

    test('should return 400 when title is missing', async () => {
      const response = await request(app)
        .post("/hikes")
        .send({ date_created: "2026-02-08T10:00:00Z" });
      expect(response.statusCode).toBe(400);
      expect(response.body.error).toContain('title');
    });

    test('should return 400 when title is an empty string', async () => {
      const response = await request(app)
        .post("/hikes")
        .send({ title: "", date_created: "2026-02-08T10:00:00Z" });
      expect(response.statusCode).toBe(400);
      expect(response.body.error).toContain('title');
    });

    test('should return 400 when title is only whitespace', async () => {
      const response = await request(app)
        .post("/hikes")
        .send({ title: "   ", date_created: "2026-02-08T10:00:00Z" });
      expect(response.statusCode).toBe(400);
      expect(response.body.error).toContain('title');
    });

    test('should return 400 when title is not a string', async () => {
      const response = await request(app)
        .post("/hikes")
        .send({ title: 999, date_created: "2026-02-08T10:00:00Z" });
      expect(response.statusCode).toBe(400);
      expect(response.body.error).toContain('title');
    });

    test('should return 400 when date_created is missing', async () => {
      const response = await request(app)
        .post("/hikes")
        .send({ title: "Mt. Rainier" });
      expect(response.statusCode).toBe(400);
      expect(response.body.error).toContain('date_created');
    });

    test('should return 400 when date_created is not a valid date', async () => {
      const response = await request(app)
        .post("/hikes")
        .send({ title: "Mt. Rainier", date_created: "not-a-date" });
      expect(response.statusCode).toBe(400);
      expect(response.body.error).toContain('date_created');
    });

    test('should return 400 when stats is a string instead of object', async () => {
      const response = await request(app)
        .post("/hikes")
        .send({ title: "Mt. Rainier", date_created: "2026-02-08T10:00:00Z", stats: "invalid" });
      expect(response.statusCode).toBe(400);
      expect(response.body.error).toContain('stats');
    });

    test('should return 400 when stats is null', async () => {
      const response = await request(app)
        .post("/hikes")
        .send({ title: "Mt. Rainier", date_created: "2026-02-08T10:00:00Z", stats: null });
      expect(response.statusCode).toBe(400);
      expect(response.body.error).toContain('stats');
    });

    test('should return 400 when stats is an array', async () => {
      const response = await request(app)
        .post("/hikes")
        .send({ title: "Mt. Rainier", date_created: "2026-02-08T10:00:00Z", stats: [1, 2] });
      expect(response.statusCode).toBe(400);
      expect(response.body.error).toContain('stats');
    });

    test('should return 400 when body is empty', async () => {
      const response = await request(app)
        .post("/hikes")
        .send({});
      expect(response.statusCode).toBe(400);
      expect(response.body.error).toBeDefined();
    });

    test('should return 500 when createHike throws an unexpected error', async () => {

      // mock createHike to throw an error without a status property
      jest.spyOn(hikeService, 'createHike').mockImplementation(() => {
        throw new Error('unexpected service failure');
      });

      const response = await request(app)
        .post("/hikes")
        .send({ title: "Mt. Rainier", date_created: "2026-02-08T10:00:00Z" });
      expect(response.statusCode).toBe(500);
      expect(response.body.error).toBe('unexpected service failure');
    });

  });

});
