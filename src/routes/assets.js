import express from 'express';
import { S3_OBJECT_URL, S3_PUBLIC_PATHS, USER_EXPORT_PATH } from '../constants/index.js';
import * as exceptions from '../exceptions/index.js';

export default ({ helper, awsStorage, logger }) => {
    const router = express.Router();

    router.get('/:env/:s3_path/:s3_file', async (req, res) => {
        if (!S3_PUBLIC_PATHS.includes(req.params.s3_path)) {
            throw new exceptions.Unauthorized('Unauthorized');
        }

        return res.redirect(`${S3_OBJECT_URL}/${req.params.env}/${req.params.s3_path}/${req.params.s3_file}`);
    });

    router.get('/:env/:s3_path/:secret/:s3_file', async (req, res) => {
        if (!helper.verifyProtectedUrl(req.params.secret, req.params.s3_file.split('.')[0])) {
            throw new exceptions.Unauthorized('Unauthorized');
        }

        const filePath = `${req.params.env}/${req.params.s3_path}/${req.params.s3_file}`;
        const isCsvFile = req.params.s3_file.endsWith('.csv');
        const isUserExport = filePath.startsWith(USER_EXPORT_PATH);

        if (isCsvFile) {
            try {
                const file = await awsStorage.read(filePath);
                res.setHeader('Content-Type', 'text/csv');
                res.setHeader('Content-Disposition', `attachment; filename="${req.params.s3_file}"`);

                res.on('finish', async () => {
                    if (isUserExport) {
                        try {
                            await awsStorage.deleteFile(filePath);
                            logger?.info(`Deleted user export file after download: ${filePath}`);
                        } catch (error) {
                            logger?.error(`Failed to delete user export file after download: ${filePath}`, error);
                        }
                    }
                });

                res.on('error', async (error) => {
                    logger?.error(`Error during file download: ${filePath}`, error);
                });

                file.pipe(res);
            } catch (error) {
                throw new exceptions.NotFound('File not found');
            }
        } else {
            res.redirect(`${S3_OBJECT_URL}/${filePath}`);
        }
    });

    return router;
};
