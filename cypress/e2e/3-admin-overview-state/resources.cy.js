const apiUrl = () => Cypress.expose('API_URL');

const apiRequest = (method, path, body, { failOnStatusCode = true } = {}) =>
  cy.request({
    method,
    url: `${apiUrl()}${path}`,
    body,
    failOnStatusCode,
    headers: { Authorization: Cypress.expose('API_FIXED_AUTH_KEY') },
  });

const deleteProjectOnceAnonymized = (projectId, attempts = 20) =>
  apiRequest('DELETE', `/api/project/${projectId}`, undefined, {
    failOnStatusCode: false,
  }).then(({ status }) => {
    if (status === 200) return;
    if (attempts <= 1) throw new Error(`Project ${projectId} was not deleted`);
    cy.wait(500);
    return deleteProjectOnceAnonymized(projectId, attempts - 1);
  });

const RESOURCE_COUNT = 12;

describe('Admin overview state: resources', () => {
  const run = Date.now();
  const term = `e2eoverview${run}`;
  let projectId;

  before(() => {
    apiRequest('POST', '/api/project', {
      name: `e2e overview state ${run}`,
      config: { allowedDomains: [new URL(Cypress.expose('ADMIN_URL')).host] },
    }).then(({ body }) => {
      projectId = body.id;
      for (let i = 1; i <= RESOURCE_COUNT; i++) {
        apiRequest('POST', `/api/project/${projectId}/resource`, {
          title: `${term} inzending ${i}`,
          summary: `Samenvatting ${i}`,
          description: `Omschrijving van inzending ${i} voor de overzichtstest.`,
          publishDate: new Date().toISOString(),
        });
      }
    });
  });

  after(() => {
    if (!projectId) return;
    apiRequest('PUT', `/api/project/${projectId}`, {
      config: { project: { projectHasEnded: true } },
    })
      .then(() =>
        apiRequest(
          'PUT',
          `/api/project/${projectId}/do-anonymize-all-users`,
          {}
        )
      )
      .then(() => deleteProjectOnceAnonymized(projectId));
  });

  it('keeps search and page after a detail page, and resets in another menu section', () => {
    cy.viewport(1600, 1000);
    cy.visit(Cypress.expose('ADMIN_URL'));
    cy.contains('Inloggen').click();

    cy.origin(Cypress.expose('AUTH_APP_URL'), () => {
      cy.location('href').should('include', '/login');
      cy.get('input[name="unique_code"]').type(
        Cypress.expose('AUTH_FIRST_LOGIN_CODE')
      );
      cy.get('input[type="submit"]').click();
      cy.wait(1000);
      cy.get('body').then(($body) => {
        if ($body.text().includes('Aanvullende gegevens')) {
          cy.get('input[name="name"]').type('Cypress');
          cy.get('button.btn').click();
        }
      });
    });
    cy.contains('Uitloggen').should('exist');

    cy.visit(`/projects/${projectId}/resources`);
    cy.get('input[placeholder="Zoeken..."]').type(term);
    cy.contains(`${term} inzending`).should('exist');

    cy.get('[test-id="page-button-1"]').click();
    cy.get('[aria-label="Pagina 2 (Huidige pagina)"]').should('exist');

    cy.contains(`${term} inzending`).click();
    cy.location('pathname').should('match', /\/resources\/\d+$/);
    cy.go('back');
    cy.get('input[placeholder="Zoeken..."]').should('have.value', term);
    cy.get('[aria-label="Pagina 2 (Huidige pagina)"]').should('exist');

    cy.contains('a', 'Widgets').click();
    cy.location('pathname').should('eq', `/projects/${projectId}/widgets`);
    cy.contains('a', 'Inzendingen').click();
    cy.location('pathname').should('eq', `/projects/${projectId}/resources`);
    cy.get('input[placeholder="Zoeken..."]').should('have.value', '');
    cy.get('[aria-label="Pagina 1 (Huidige pagina)"]').should('exist');
  });
});
