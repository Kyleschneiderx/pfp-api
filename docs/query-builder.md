# QueryBuilder

A utility class for building Sequelize queries with filtering, pagination, sorting, searching, and including associations.

## Overview

QueryBuilder simplifies the construction of complex Sequelize queries by providing a fluent interface for common query operations. It accepts filter parameters (typically from HTTP requests) and generates Sequelize-compatible query options.

## Initialization

```javascript
import QueryBuilder from './utils/query-builder.js';

const filter = {
    page: 1,
    page_items: 20,
    status: 'active',
    search: 'john',
    include: ['profile', 'orders'],
    sort: [['created_at', 'DESC']]
};

const queryBuilder = QueryBuilder.init(filter);
```

## Methods

### allowedInclude(includes)

Generates Sequelize include options for associations.

**Parameters:**
- `includes` - Array of association aliases or tuples `[alias, callback]`

**Example:**
```javascript
const includeOptions = queryBuilder.allowedInclude([
    'profile',
    'orders',
    ['address', () => ({ attributes: ['street', 'city'] })]
]);
```

### allowedFilter(field)

Generates WHERE conditions for filtering.

**Parameters:**
- `field` - String (field name) or object with:
  - `field` - Filter parameter name
  - `column` - Database column name (optional)
  - `op` - Sequelize operator (optional)
  - `callback` - Transform function (optional)

**Example:**
```javascript
const statusFilter = queryBuilder.allowedFilter('status');
const dateFilter = queryBuilder.allowedFilter({
    field: 'created_date',
    column: 'created_at',
    op: 'gte'
});
```

### allowedSearch(fields)

Generates OR conditions for searching across multiple fields.

**Parameters:**
- `fields` - Array of field names to search

**Example:**
```javascript
const searchConditions = queryBuilder.allowedSearch(['name', 'email', 'phone']);
```

### allowedPaginate()

Generates limit and offset for pagination.

**Returns:** `{ limit, offset }`

**Example:**
```javascript
const pagination = queryBuilder.allowedPaginate();
// { limit: 20, offset: 0 }
```

### allowedSort(fields)

Generates ORDER BY clause.

**Parameters:**
- `fields` - Array of field names or tuples `[filterName, columnName]`

**Example:**
```javascript
const sortOptions = queryBuilder.allowedSort([
    'name',
    'email',
    ['created_date', 'created_at']
]);
```

### paginateResult({ count, rows })

Formats Sequelize findAndCountAll results with pagination metadata.

**Parameters:**
- `count` - Total record count
- `rows` - Array of records

**Returns:** `{ data, page, page_items, max_page }`

## Complete Use Case

### Service Layer Example

```javascript
import QueryBuilder from '../utils/query-builder.js';
import { Patient } from '../database/models/patient.js';

export class PatientService {
    async listPatients(filter) {
        const queryBuilder = QueryBuilder.init(filter);

        const options = {
            where: {
                ...queryBuilder.allowedFilter('status'),
                ...queryBuilder.allowedFilter({
                    field: 'age',
                    op: 'gte'
                }),
                ...queryBuilder.allowedSearch(['first_name', 'last_name', 'email'])
            },
            ...queryBuilder.allowedInclude(['profile', 'appointments']),
            ...queryBuilder.allowedSort([
                'first_name',
                'last_name',
                ['created_date', 'created_at']
            ]),
            ...queryBuilder.allowedPaginate()
        };

        const result = await Patient.findAndCountAll(options);
        return queryBuilder.paginateResult(result);
    }
}
```

### Controller Example

```javascript
export class PatientController {
    async index(req, res) {
        const filter = {
            page: parseInt(req.query.page) || 1,
            page_items: parseInt(req.query.page_items) || 50,
            status: req.query.status,
            age: req.query.age,
            search: req.query.search,
            include: req.query.include?.split(',') || [],
            sort: req.query.sort ? JSON.parse(req.query.sort) : []
        };

        const result = await patientService.listPatients(filter);
        res.json(result);
    }
}
```

### API Request Example

```
GET /api/patients?page=1&page_items=20&status=active&age=18&search=john&include=profile,appointments&sort=[["created_date","DESC"]]
```

## Sample Response

```json
{
    "data": [
        {
            "id": 1,
            "first_name": "John",
            "last_name": "Doe",
            "email": "john.doe@example.com",
            "status": "active",
            "age": 35,
            "created_at": "2024-01-15T10:30:00.000Z",
            "profile": {
                "id": 1,
                "bio": "Patient profile information",
                "phone": "+1234567890"
            },
            "appointments": [
                {
                    "id": 101,
                    "date": "2024-02-01T14:00:00.000Z",
                    "type": "consultation"
                }
            ]
        },
        {
            "id": 2,
            "first_name": "Johnny",
            "last_name": "Smith",
            "email": "johnny.smith@example.com",
            "status": "active",
            "age": 42,
            "created_at": "2024-01-10T09:15:00.000Z",
            "profile": {
                "id": 2,
                "bio": "Another patient profile",
                "phone": "+1987654321"
            },
            "appointments": []
        }
    ],
    "page": 1,
    "page_items": 20,
    "max_page": 5
}
```

## Advanced Filtering Examples

### Using Operators

```javascript
// Greater than or equal
queryBuilder.allowedFilter({
    field: 'age',
    op: 'gte'
});

// LIKE operator
queryBuilder.allowedFilter({
    field: 'name',
    op: 'like'
});

// IN operator
queryBuilder.allowedFilter({
    field: 'status',
    op: 'in'
});
```

### Using Callbacks

```javascript
// Transform date string to Date object
queryBuilder.allowedFilter({
    field: 'start_date',
    column: 'created_at',
    op: 'gte',
    callback: (value) => new Date(value)
});

// Use Sequelize functions
queryBuilder.allowedFilter({
    field: 'year',
    callback: (value, { sequelize }) => sequelize.where(
        sequelize.fn('YEAR', sequelize.col('created_at')),
        value
    )
});
```

## Notes

- Default pagination: page=1, page_items=50
- Default sorting: id DESC
- Search uses LIKE with wildcards (%search%)
- All methods return empty objects/arrays when filter parameters are missing
