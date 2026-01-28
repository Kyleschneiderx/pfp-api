# feature-test

#Feature Test

-   Feature test is necessary to ensure that we're delivering a working and bug free product to the client. This test ensure that the whole feature is working from end to end.

##Mock

-   Mocking is necessary for testing specially for 3rd party services that the system is using just like for example in this project we're using Stripe, AWS S3, AWS SES, and some other services. This is necessary to not make a real request to the services to avoid rate limiting unecessary cost if they have a cost per request. This mocking is a controlled testing when it comes to 3rd party implementation as they should have their own testing on their end.

##Directories

-   All the mocking should be in @src/jest/mocks. Helpers (e.g. setupMocks, getAdminToken) go in @src/jest/helpers.
-   Feature test cases should be in the @src/tests/ directory
-   Separate the test files just like how it is structured in the controller but root for all these should be feature directory

## Coverage

-   Test must cover at least 80% of the features.
