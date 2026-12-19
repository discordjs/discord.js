import { makeURLSearchParams, type RawFile, type REST } from '@discordjs/rest';
import {
	Routes,
	type RESTDeleteAPIInviteTargetUserResult,
	type RESTGetAPIInviteTargetUsersResult,
	type RESTDeleteAPIInviteResult,
	type RESTGetAPIInviteQuery,
	type RESTGetAPIInviteResult,
	type RESTGetAPIInviteTargetUsersJobStatusResult,
	type RESTPostAPIInviteTargetUsersBulkAddJSONBody,
	type RESTPostAPIInviteTargetUsersBulkAddResult,
	type RESTPostAPIInviteTargetUsersBulkDeleteJSONBody,
	type RESTPostAPIInviteTargetUsersBulkDeleteResult,
	type RESTPutAPIInviteTargetUserResult,
	type Snowflake,
} from 'discord-api-types/v10';
import type { RequestOptions, RequestOptionsWithReason } from '../util/types.js';

export class InvitesAPI {
	public constructor(private readonly rest: REST) {}

	/**
	 * Fetches an invite
	 *
	 * @see {@link https://docs.discord.com/developers/resources/invite#get-invite}
	 * @param code - The invite code
	 * @param query - The options for fetching the invite
	 * @param options - The options for fetching the invite
	 */
	public async get(code: string, query: RESTGetAPIInviteQuery = {}, options: RequestOptions = {}) {
		return this.rest.get(Routes.invite(code), {
			...options,
			query: makeURLSearchParams(query),
		}) as Promise<RESTGetAPIInviteResult>;
	}

	/**
	 * Deletes an invite
	 *
	 * @see {@link https://docs.discord.com/developers/resources/invite#delete-invite}
	 * @param code - The invite code
	 * @param options - The options for deleting the invite
	 */
	public async delete(code: string, options: RequestOptionsWithReason = {}) {
		return this.rest.delete(Routes.invite(code), options) as Promise<RESTDeleteAPIInviteResult>;
	}

	/**
	 * Fetches an invite's target users
	 *
	 * @see {@link https://docs.discord.com/developers/resources/invite#get-target-users}
	 * @param code - The invite code
	 * @param options - The options for fetching the invite target users
	 * @returns
	 */
	public async getTargetUsers(code: string, options: RequestOptions = {}) {
		return this.rest.get(Routes.inviteTargetUsers(code), options) as Promise<RESTGetAPIInviteTargetUsersResult>;
	}

	/**
	 * Updates an invite's target users
	 *
	 * @see {@link https://docs.discord.com/developers/resources/invite#update-target-users}
	 * @param code - The invite code
	 * @param targetUsersFile - A CSV file with a single column of user ids
	 * for all the users able to accept this invite
	 * @param options - The options for updating the invite target users
	 * @returns
	 */
	public async updateTargetUsers(code: string, targetUsersFile: RawFile, options: RequestOptions = {}) {
		await this.rest.put(Routes.inviteTargetUsers(code), {
			...options,
			files: [{ key: 'target_users_file', contentType: 'text/csv', ...targetUsersFile }],
		});
	}

	/**
	 * Adds a target user to an invite
	 *
	 * @see {@link https://docs.discord.com/developers/resources/invite#add-target-user}
	 * @param code - The invite code
	 * @param userId - The id of the user to add
	 * @param options - The options for adding the invite target user
	 */
	public async addTargetUser(code: string, userId: Snowflake, options: RequestOptions = {}) {
		return this.rest.put(Routes.inviteTargetUser(code, userId), options) as Promise<RESTPutAPIInviteTargetUserResult>;
	}

	/**
	 * Removes a target user from an invite
	 *
	 * @see {@link https://docs.discord.com/developers/resources/invite#remove-target-user}
	 * @param code - The invite code
	 * @param userId - The id of the user to remove
	 * @param options - The options for removing the invite target user
	 */
	public async removeTargetUser(code: string, userId: Snowflake, options: RequestOptions = {}) {
		return this.rest.delete(
			Routes.inviteTargetUser(code, userId),
			options,
		) as Promise<RESTDeleteAPIInviteTargetUserResult>;
	}

	/**
	 * Adds multiple target users to an invite
	 *
	 * @see {@link https://docs.discord.com/developers/resources/invite#bulk-add-target-users}
	 * @param code - The invite code
	 * @param body - The data for adding the invite target users
	 * @param options - The options for adding the invite target users
	 */
	public async bulkAddTargetUsers(
		code: string,
		body: RESTPostAPIInviteTargetUsersBulkAddJSONBody,
		options: RequestOptions = {},
	) {
		return this.rest.post(Routes.inviteTargetUsersBulkAdd(code), {
			...options,
			body,
		}) as Promise<RESTPostAPIInviteTargetUsersBulkAddResult>;
	}

	/**
	 * Removes multiple target users from an invite
	 *
	 * @see {@link https://docs.discord.com/developers/resources/invite#bulk-delete-target-users}
	 * @param code - The invite code
	 * @param body - The data for removing the invite target users
	 * @param options - The options for removing the invite target users
	 */
	public async bulkDeleteTargetUsers(
		code: string,
		body: RESTPostAPIInviteTargetUsersBulkDeleteJSONBody,
		options: RequestOptions = {},
	) {
		return this.rest.post(Routes.inviteTargetUsersBulkDelete(code), {
			...options,
			body,
		}) as Promise<RESTPostAPIInviteTargetUsersBulkDeleteResult>;
	}

	/**
	 * Fetches an invite's target users job status
	 *
	 * @see {@link https://docs.discord.com/developers/resources/invite#get-target-users-job-status}
	 * @param code - The invite code
	 * @param options - The options for fetching the invite target users job status
	 * @returns
	 */
	public async getTargetUsersJobStatus(code: string, options: RequestOptions = {}) {
		return this.rest.get(
			Routes.inviteTargetUsersJobStatus(code),
			options,
		) as Promise<RESTGetAPIInviteTargetUsersJobStatusResult>;
	}
}
