import { jest } from '@jest/globals';

export const mockAwsStorage = {
    write: jest.fn(),
    read: jest.fn().mockResolvedValue(Buffer.from('')),
    readToString: jest.fn().mockResolvedValue(''),
    delete: jest.fn(),
    exists: jest.fn(),
    directoryExists: jest.fn().mockResolvedValue(false),
    list: jest.fn().mockReturnValue({ toArray: jest.fn().mockResolvedValue([]) }),
    move: jest.fn(),
    copy: jest.fn(),
};

export default mockAwsStorage;
