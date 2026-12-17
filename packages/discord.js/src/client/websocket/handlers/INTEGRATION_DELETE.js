export default (client, { d: data }) => {
  client.actions.IntegrationDelete.handle(data);
};
