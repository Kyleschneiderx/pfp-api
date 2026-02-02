import * as exceptions from '../../../exceptions/index.js';
import BadRequest from '../../../exceptions/bad-request.js';
import NotFound from '../../../exceptions/not-found.js';
import Unauthorized from '../../../exceptions/unauthorized.js';
import Forbidden from '../../../exceptions/forbidden.js';
import InternalServerError from '../../../exceptions/internal-server-error.js';
import Conflict from '../../../exceptions/conflict.js';
import UnprocessableEntity from '../../../exceptions/unprocessable-entity.js';

describe('Exceptions', () => {
    it('re-exports all exception classes from index', () => {
        expect(exceptions.BadRequest).toBe(BadRequest);
        expect(exceptions.NotFound).toBe(NotFound);
        expect(exceptions.Unauthorized).toBe(Unauthorized);
        expect(exceptions.Forbidden).toBe(Forbidden);
        expect(exceptions.InternalServerError).toBe(InternalServerError);
        expect(exceptions.Conflict).toBe(Conflict);
        expect(exceptions.UnprocessableEntity).toBe(UnprocessableEntity);
    });

    const exceptionClasses = [
        [BadRequest, 400],
        [NotFound, 404],
        [Unauthorized, 401],
        [Forbidden, 403],
        [InternalServerError, 500],
        [Conflict, 409],
        [UnprocessableEntity, 422],
    ];

    exceptionClasses.forEach(([ExceptionClass, statusCode]) => {
        describe(ExceptionClass.name, () => {
            it('extends Error', () => {
                const err = new ExceptionClass('test');
                expect(err).toBeInstanceOf(Error);
                expect(err).toBeInstanceOf(ExceptionClass);
            });
            it('sets statusCode and isCustom', () => {
                const err = new ExceptionClass('msg');
                expect(err.statusCode).toBe(statusCode);
                expect(err.isCustom).toBe(true);
            });
            it('stringifies message in constructor', () => {
                const err = new ExceptionClass('plain');
                expect(err.message).toBe('"plain"');
            });
        });
    });
});
