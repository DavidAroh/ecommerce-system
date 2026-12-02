import { Router } from "express";
import { validate } from "../middleware/validate.js";
import * as schemas from "../schemas/catalog.js";

export function catalogRoutes(catalog) {
  const router = Router();
  router.get(
    "/departments",
    validate(schemas.listDepartments),
    async (req, res) =>
      res.json(await catalog.departments(req.validated.query)),
  );
  router.get("/courses", validate(schemas.listCourses), async (req, res) =>
    res.json(await catalog.courses(req.validated.query)),
  );
  router.get("/books", validate(schemas.listBooks), async (req, res) =>
    res.json(await catalog.books(req.validated.query)),
  );
  router.get("/books/:id", validate(schemas.getBook), async (req, res) =>
    res.json(await catalog.book(req.validated.params.id)),
  );
  return router;
}
